"use server";

import { createClient, createAdminClient } from "@/lib/db/client";
import { getUser } from "@/lib/auth/session";
import {
  createSumupAuthorize,
  captureCheckout,
  cancelAuthorization,
  getCheckout,
} from "@/lib/sumup/client";
import { sendEmail } from "@/lib/email/client";
import { bookingCancelledTemplate } from "@/lib/email/templates/booking-cancelled";
import { bookingConfirmationTemplate } from "@/lib/email/templates/booking-confirmation";
import { generateSlots } from "@/lib/availability/slots";
import { z } from "zod";
import { addMinutes, format } from "date-fns";
import { fr } from "date-fns/locale";
import { revalidatePath } from "next/cache";

const CreateBookingSchema = z.object({
  salonId: z.string().uuid(),
  barberId: z.string().uuid(),
  serviceId: z.string().uuid(),
  startAt: z.string().datetime(),
  guestEmail: z.string().email().optional(),
});

export async function createBooking(
  input: z.infer<typeof CreateBookingSchema>,
) {
  const parsed = CreateBookingSchema.safeParse(input);
  if (!parsed.success) return { error: "Données invalides" };

  const admin = createAdminClient();
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  const { data: service } = await admin
    .from("services")
    .select("duration_min, price_cents")
    .eq("id", parsed.data.serviceId)
    .single();
  if (!service) return { error: "Service introuvable" };

  const startAt = new Date(parsed.data.startAt);
  const endAt = addMinutes(startAt, service.duration_min);

  // Guard: reject if the slot is already taken
  const { data: conflicts } = await admin
    .from("bookings")
    .select("id")
    .eq("barber_id", parsed.data.barberId)
    .in("status", ["pending", "confirmed"])
    .lt("start_at", endAt.toISOString())
    .gt("end_at", startAt.toISOString())
    .limit(1);
  if (conflicts && conflicts.length > 0) return { error: "Créneau déjà pris" };

  // Create SumUp checkout first (before inserting booking)
  // Skip when SUMUP_API_KEY is not configured (local dev / sandbox)
  const tempRef = `booking_${Date.now()}`;
  let sumupCheckout: any = null;
  if (process.env.SUMUP_API_KEY) {
    try {
      sumupCheckout = await createSumupAuthorize({
        amount: service.price_cents,
        currency: "EUR",
        checkoutReference: tempRef,
      });
    } catch (e: any) {
      return { error: `SumUp indisponible : ${e.message}` };
    }
  }

  const { data: booking, error } = await admin
    .from("bookings")
    .insert({
      salon_id: parsed.data.salonId,
      client_id: authUser?.id ?? null,
      barber_id: parsed.data.barberId,
      service_id: parsed.data.serviceId,
      guest_email: authUser ? null : (parsed.data.guestEmail ?? null),
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
      status: "pending",
      sumup_checkout_id: sumupCheckout?.id ?? null,
      sumup_authorized_amount_cents: sumupCheckout ? service.price_cents : null,
      lock_expires_at: addMinutes(new Date(), 10).toISOString(),
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") return { error: "Créneau déjà pris" };
    return { error: "Erreur lors de la réservation" };
  }

  return { booking };
}

export async function cancelBooking(bookingId: string, reason?: string) {
  const user = await getUser();
  if (!user) return { error: "Non authentifié" };
  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select(
      "*, users!client_id(full_name, email), barbers(users(full_name)), services(name)",
    )
    .eq("id", bookingId)
    .single();
  if (!booking) return { error: "Réservation introuvable" };

  const isOwner = booking.client_id === user.id;
  const isStaff = user.roles.some((r: string) =>
    ["barber", "owner"].includes(r),
  );
  if (!isOwner && !isStaff) return { error: "Non autorisé" };

  // Release SumUp authorization
  if (booking.sumup_checkout_id) {
    await cancelAuthorization(booking.sumup_checkout_id).catch(console.error);
  }

  await admin
    .from("bookings")
    .update({
      status: "cancelled",
      cancellation_reason: reason ?? null,
      cancelled_by: user.id,
    })
    .eq("id", bookingId);

  // Notify client by email
  const email = (booking.users as any)?.email ?? booking.guest_email;
  if (email) {
    const startAt = new Date(booking.start_at);
    const { subject, html } = bookingCancelledTemplate({
      clientName: (booking.users as any)?.full_name ?? "Client",
      barberName: (booking.barbers as any)?.users?.full_name ?? "Coiffeur",
      serviceName: (booking.services as any)?.name ?? "",
      date: format(startAt, "d MMMM yyyy", { locale: fr }),
      time: format(startAt, "HH:mm"),
    });
    await sendEmail({ to: { email }, subject, htmlContent: html }).catch(
      console.error,
    );
  }

  return { success: true };
}

export async function completeBooking(bookingId: string) {
  const admin = createAdminClient();
  const { error } = await admin
    .from("bookings")
    .update({ status: "completed" })
    .eq("id", bookingId)
    .eq("status", "confirmed");
  if (error) return { error: "Erreur" };

  // Cancel SumUp authorization (booking honored = no charge)
  const { data: booking } = await admin
    .from("bookings")
    .select("sumup_checkout_id, client_id, salon_id")
    .eq("id", bookingId)
    .single();
  if (booking?.sumup_checkout_id) {
    await cancelAuthorization(booking.sumup_checkout_id).catch(console.error);
  }

  // Attribute loyalty stamp (idempotent via loyalty_stamp_events)
  if (booking?.client_id) {
    const { data: existing } = await admin
      .from("loyalty_stamp_events")
      .select("id")
      .eq("booking_id", bookingId)
      .single();
    if (!existing) {
      await admin
        .from("loyalty_cards")
        .upsert(
          { client_id: booking.client_id, salon_id: booking.salon_id },
          { onConflict: "client_id,salon_id" },
        );
      const { data: card } = await admin
        .from("loyalty_cards")
        .select("id, stamp_count, total_visits")
        .eq("client_id", booking.client_id)
        .eq("salon_id", booking.salon_id)
        .single();
      if (card) {
        await admin
          .from("loyalty_cards")
          .update({
            stamp_count: card.stamp_count + 1,
            total_visits: card.total_visits + 1,
          })
          .eq("id", card.id);
        await admin.from("loyalty_stamp_events").insert({
          booking_id: bookingId,
          loyalty_card_id: card.id,
        });
      }
    }
  }

  return { success: true };
}

export async function getAvailableSlots(
  barberId: string,
  serviceId: string,
  dateStr: string,
  excludeBookingId?: string,
) {
  const admin = createAdminClient();
  const date = new Date(dateStr + "T00:00:00Z");

  const [
    { data: service },
    { data: availabilities },
    { data: exceptions },
    { data: bookings },
  ] = await Promise.all([
    admin.from("services").select("duration_min").eq("id", serviceId).single(),
    admin
      .from("availabilities")
      .select("day_of_week, start_time, end_time")
      .eq("barber_id", barberId),
    admin
      .from("availability_exceptions")
      .select("date, unavailable_all_day, start_time, end_time")
      .eq("barber_id", barberId),
    admin
      .from("bookings")
      .select("start_at, end_at")
      .eq("barber_id", barberId)
      .in("status", ["pending", "confirmed"])
      .neq("id", excludeBookingId ?? "00000000-0000-0000-0000-000000000000"),
  ]);

  if (!service) return { slots: [] };

  const slots = generateSlots({
    availabilities: availabilities ?? [],
    exceptions: (exceptions ?? []).map((e) => ({
      ...e,
      unavailable_all_day: e.unavailable_all_day ?? false,
    })),
    existingBookings: bookings ?? [],
    serviceDurationMin: service.duration_min,
    date,
  });

  return { slots };
}

export async function rescheduleBooking(bookingId: string, newStartAt: string) {
  const user = await getUser();
  if (!user) return { error: "Non authentifié" };
  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select("*, services(duration_min), salons(cancellation_window_hours)")
    .eq("id", bookingId)
    .single();
  if (!booking) return { error: "Réservation introuvable" };

  const isOwner = booking.client_id === user.id;
  const isStaff = user.roles.some((r: string) =>
    ["barber", "owner"].includes(r),
  );
  if (!isOwner && !isStaff) return { error: "Non autorisé" };

  const windowHours = (booking.salons as any)?.cancellation_window_hours ?? 24;
  const hoursUntil =
    (new Date(booking.start_at).getTime() - Date.now()) / 3600000;
  if (hoursUntil < windowHours) {
    return {
      error: `Modification impossible moins de ${windowHours}h avant le rendez-vous`,
    };
  }

  const durationMin = (booking.services as any)?.duration_min ?? 30;
  const startAt = new Date(newStartAt);
  const endAt = addMinutes(startAt, durationMin);

  const { error } = await admin
    .from("bookings")
    .update({
      start_at: startAt.toISOString(),
      end_at: endAt.toISOString(),
    })
    .eq("id", bookingId);

  if (error) {
    if (error.code === "23505") return { error: "Créneau déjà pris" };
    return { error: "Erreur lors du déplacement" };
  }

  revalidatePath("/account");
  return { success: true };
}

export async function getWeekBookings(weekStartStr: string, barberId?: string) {
  const admin = createAdminClient();
  const weekStart = new Date(weekStartStr + "T00:00:00Z");
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 3600 * 1000);

  const base = admin
    .from("bookings")
    .select(
      "id, start_at, end_at, status, guest_email, barber_id, users!client_id(full_name, email), barbers(id, users(full_name)), services(id, name, price_cents, color)",
    )
    .gte("start_at", weekStart.toISOString())
    .lt("start_at", weekEnd.toISOString())
    .neq("status", "cancelled")
    .order("start_at");

  const { data, error } = await (barberId
    ? base.eq("barber_id", barberId)
    : base);
  if (error) console.error("[getWeekBookings]", error.message);
  return data ?? [];
}

export async function triggerNoShow(bookingId: string) {
  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("sumup_checkout_id")
    .eq("id", bookingId)
    .single();

  // If there's a SumUp authorization, capture it (charge the client)
  if (booking?.sumup_checkout_id) {
    try {
      await captureCheckout(booking.sumup_checkout_id);
    } catch (err: any) {
      await admin
        .from("bookings")
        .update({ status: "no_show_failed" })
        .eq("id", bookingId);
      return { error: `Capture SumUp échouée : ${err.message}` };
    }
  }

  await admin
    .from("bookings")
    .update({ status: "no_show" })
    .eq("id", bookingId);
  return { success: true };
}

// Called client-side after SumUp widget success, as a fallback to the webhook
// (webhook can't reach localhost in dev; in production both run — idempotent)
// Security: verifies checkout status with SumUp before confirming
export async function confirmBookingAfterPayment(bookingId: string) {
  const supabase = await createClient();
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select(
      "status, client_id, sumup_checkout_id, guest_email, users!client_id(full_name, email), barbers(users(full_name)), services(name), start_at",
    )
    .eq("id", bookingId)
    .single();

  if (!booking) return { error: "Réservation introuvable" };

  // Verify the caller owns this booking
  if (authUser) {
    if (booking.client_id !== authUser.id) return { error: "Non autorisé" };
  } else {
    // Guest: booking must have been created in this session (no client_id)
    if (booking.client_id !== null) return { error: "Non autorisé" };
  }

  if (booking.status === "confirmed") return { success: true }; // already confirmed by webhook

  // Verify payment with SumUp before confirming
  if (booking.sumup_checkout_id) {
    const checkout = await getCheckout(booking.sumup_checkout_id).catch(
      () => null,
    );
    const paid =
      checkout?.status === "PAID" || checkout?.status === "AUTHORIZED";
    if (!paid) return { error: "Paiement non vérifié" };
  }

  await admin
    .from("bookings")
    .update({ status: "confirmed" })
    .eq("id", bookingId);

  // Send confirmation email
  const email = (booking.users as any)?.email ?? booking.guest_email;
  if (email) {
    const startAt = new Date(booking.start_at);
    const { subject, html } = bookingConfirmationTemplate({
      clientName: (booking.users as any)?.full_name ?? "Client",
      barberName: (booking.barbers as any)?.users?.full_name ?? "Coiffeur",
      serviceName: (booking.services as any)?.name ?? "",
      date: format(startAt, "d MMMM yyyy", { locale: fr }),
      time: format(startAt, "HH:mm"),
    });
    await sendEmail({ to: { email }, subject, htmlContent: html }).catch(
      console.error,
    );
  }

  return { success: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/session";

export async function inviteBarber(data: {
  name: string;
  email: string;
  bio?: string;
  salonId: string;
}) {
  await requireRole("owner");
  const admin = createAdminClient();

  // Check if a user with this email already exists
  const { data: existing } = await admin
    .from("users")
    .select("id, roles")
    .eq("email", data.email)
    .maybeSingle();

  let userId: string;

  if (existing) {
    userId = existing.id;
    if (!existing.roles.includes("barber")) {
      await admin
        .from("users")
        .update({ roles: [...existing.roles, "barber"], full_name: data.name })
        .eq("id", existing.id);
    }
  } else {
    // Invite via Supabase Auth (sends invite email)
    const { data: invited, error: inviteErr } =
      await admin.auth.admin.inviteUserByEmail(data.email, {
        data: { full_name: data.name },
      });
    if (inviteErr || !invited.user)
      return { error: inviteErr?.message ?? "Invitation échouée" };
    userId = invited.user.id;
    // Create user profile row (no trigger in this project)
    await admin.from("users").insert({
      id: userId,
      email: data.email,
      full_name: data.name,
      roles: ["barber"],
    });
  }

  // Check not already a barber
  const { data: existingBarber } = await admin
    .from("barbers")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (existingBarber) return { error: "Ce compte est déjà un coiffeur" };

  await admin.from("barbers").insert({
    user_id: userId,
    salon_id: data.salonId,
    bio: data.bio ?? null,
    is_active: true,
  });

  revalidatePath("/admin");
  return { success: true };
}

export async function upsertBarber(data: {
  userId?: string;
  salonId?: string;
  bio?: string;
  photoUrl?: string;
  isActive?: boolean;
  id?: string;
}) {
  await requireRole("owner");
  const admin = createAdminClient();
  if (data.id) {
    const patch: Record<string, unknown> = {};
    if (data.bio !== undefined) patch.bio = data.bio || null;
    if (data.photoUrl !== undefined) patch.photo_url = data.photoUrl || null;
    if (data.isActive !== undefined) patch.is_active = data.isActive;
    await admin.from("barbers").update(patch).eq("id", data.id);
  } else {
    await admin.from("barbers").insert({
      user_id: data.userId,
      salon_id: data.salonId,
      bio: data.bio ?? null,
      photo_url: data.photoUrl ?? null,
      is_active: data.isActive ?? true,
    });
    // Add barber role to user
    const { data: user } = await admin
      .from("users")
      .select("roles")
      .eq("id", data.userId)
      .single();
    if (user && !user.roles.includes("barber")) {
      await admin
        .from("users")
        .update({ roles: [...user.roles, "barber"] })
        .eq("id", data.userId);
    }
  }
  revalidatePath("/admin");
  return { success: true };
}

export async function deleteBarber(id: string) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin.from("barbers").delete().eq("id", id);
  revalidatePath("/admin");
  return { success: true };
}

export async function upsertServiceCategory(data: {
  salonId: string;
  name: string;
  sortOrder?: number;
  id?: string;
}) {
  await requireRole("owner");
  const admin = createAdminClient();
  if (data.id) {
    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.sortOrder !== undefined) patch.sort_order = data.sortOrder;
    await admin.from("service_categories").update(patch).eq("id", data.id);
  } else {
    await admin.from("service_categories").insert({
      salon_id: data.salonId,
      name: data.name,
      sort_order: data.sortOrder ?? 0,
    });
  }
  revalidatePath("/admin");
  return { success: true };
}

export async function deleteServiceCategory(id: string) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin.from("service_categories").delete().eq("id", id);
  revalidatePath("/admin");
  return { success: true };
}

export async function upsertService(data: {
  salonId?: string;
  name?: string;
  categoryId?: string;
  description?: string;
  durationMin?: number;
  priceCents?: number;
  isActive?: boolean;
  color?: string | null;
  id?: string;
}) {
  await requireRole("owner");
  const admin = createAdminClient();
  if (data.id) {
    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.categoryId !== undefined)
      patch.category_id = data.categoryId || null;
    if (data.description !== undefined)
      patch.description = data.description || null;
    if (data.durationMin !== undefined) patch.duration_min = data.durationMin;
    if (data.color !== undefined) patch.color = data.color || null;
    if (data.priceCents !== undefined) patch.price_cents = data.priceCents;
    if (data.isActive !== undefined) patch.is_active = data.isActive;
    await admin.from("services").update(patch).eq("id", data.id);
    revalidatePath("/admin");
    return { success: true, id: data.id };
  } else {
    const { data: inserted } = await admin
      .from("services")
      .insert({
        salon_id: data.salonId,
        name: data.name,
        category_id: data.categoryId ?? null,
        description: data.description ?? null,
        duration_min: data.durationMin,
        price_cents: data.priceCents,
        is_active: data.isActive ?? true,
        color: data.color ?? null,
      })
      .select("id")
      .single();
    revalidatePath("/admin");
    return { success: true, id: inserted?.id as string };
  }
}

export async function reorderCategories(orderedIds: string[]) {
  await requireRole("owner");
  const admin = createAdminClient();
  await Promise.all(
    orderedIds.map((id, index) =>
      admin
        .from("service_categories")
        .update({ sort_order: index })
        .eq("id", id),
    ),
  );
  revalidatePath("/admin");
  return { success: true };
}

export async function reorderServices(orderedIds: string[]) {
  await requireRole("owner");
  const admin = createAdminClient();
  await Promise.all(
    orderedIds.map((id, index) =>
      admin.from("services").update({ sort_order: index }).eq("id", id),
    ),
  );
  revalidatePath("/admin");
  return { success: true };
}

export async function reorderBarbers(orderedIds: string[]) {
  await requireRole("owner");
  const admin = createAdminClient();
  await Promise.all(
    orderedIds.map((id, index) =>
      admin.from("barbers").update({ sort_order: index }).eq("id", id),
    ),
  );
  revalidatePath("/admin");
  return { success: true };
}

export async function reorderLoyaltyRewards(orderedIds: string[]) {
  await requireRole("owner");
  const admin = createAdminClient();
  await Promise.all(
    orderedIds.map((id, index) =>
      admin.from("loyalty_rewards").update({ sort_order: index }).eq("id", id),
    ),
  );
  revalidatePath("/admin");
  return { success: true };
}

export async function deleteService(id: string) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin.from("services").delete().eq("id", id);
  revalidatePath("/admin");
  return { success: true };
}

export async function upsertLoyaltyReward(data: {
  salonId?: string;
  stampsRequired?: number;
  rewardDescription?: string;
  isActive?: boolean;
  id?: string;
}) {
  await requireRole("owner");
  const admin = createAdminClient();
  if (data.id) {
    const patch: Record<string, unknown> = {};
    if (data.stampsRequired !== undefined)
      patch.stamps_required = data.stampsRequired;
    if (data.rewardDescription !== undefined)
      patch.reward_description = data.rewardDescription;
    if (data.isActive !== undefined) patch.is_active = data.isActive;
    await admin.from("loyalty_rewards").update(patch).eq("id", data.id);
  } else {
    await admin.from("loyalty_rewards").insert({
      salon_id: data.salonId,
      stamps_required: data.stampsRequired,
      reward_description: data.rewardDescription,
      is_active: data.isActive ?? true,
    });
  }
  revalidatePath("/admin");
  return { success: true };
}

export async function addShopClosure(data: {
  salonId: string;
  startDate: string;
  endDate: string;
  note?: string;
}) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin.from("shop_closures").insert({
    salon_id: data.salonId,
    start_date: data.startDate,
    end_date: data.endDate,
    note: data.note ?? null,
  });
  revalidatePath("/admin");
  return { success: true };
}

export async function deleteShopClosure(id: string) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin.from("shop_closures").delete().eq("id", id);
  revalidatePath("/admin");
  return { success: true };
}

export async function deleteLoyaltyReward(id: string) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin.from("loyalty_rewards").delete().eq("id", id);
  revalidatePath("/admin");
  return { success: true };
}

export async function setBarberServices(
  barberId: string,
  serviceIds: string[],
) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin.from("barber_services").delete().eq("barber_id", barberId);
  if (serviceIds.length > 0) {
    await admin
      .from("barber_services")
      .insert(
        serviceIds.map((sid) => ({ barber_id: barberId, service_id: sid })),
      );
  }
  revalidatePath("/admin");
  return { success: true };
}

export async function setServiceBarbers(
  serviceId: string,
  barberIds: string[],
) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin.from("barber_services").delete().eq("service_id", serviceId);
  if (barberIds.length > 0) {
    await admin
      .from("barber_services")
      .insert(
        barberIds.map((bid) => ({ barber_id: bid, service_id: serviceId })),
      );
  }
  revalidatePath("/admin");
  return { success: true };
}

export async function createAdminBooking(data: {
  barberId: string;
  serviceId: string;
  startAt: string;
  clientEmail: string;
}) {
  await requireRole("owner");
  const admin = createAdminClient();

  const { data: service } = await admin
    .from("services")
    .select("duration_min, salon_id")
    .eq("id", data.serviceId)
    .single();
  if (!service) return { error: "Prestation introuvable" };

  const startDate = new Date(data.startAt);
  const endDate = new Date(
    startDate.getTime() + service.duration_min * 60 * 1000,
  );

  // Prevent double-booking: check for overlapping confirmed/pending appointments
  const { data: conflicts } = await admin
    .from("bookings")
    .select("id")
    .eq("barber_id", data.barberId)
    .in("status", ["pending", "confirmed"])
    .lt("start_at", endDate.toISOString())
    .gt("end_at", startDate.toISOString())
    .limit(1);
  if (conflicts && conflicts.length > 0)
    return { error: "Ce créneau est déjà pris pour ce coiffeur" };

  const { data: user } = await admin
    .from("users")
    .select("id")
    .eq("email", data.clientEmail)
    .maybeSingle();

  const { error } = await admin.from("bookings").insert({
    salon_id: service.salon_id,
    barber_id: data.barberId,
    service_id: data.serviceId,
    start_at: startDate.toISOString(),
    end_at: endDate.toISOString(),
    status: "confirmed",
    client_id: user?.id ?? null,
    guest_email: user ? null : data.clientEmail,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin");
  return { success: true };
}

export async function getBarberDayBookings(
  barberId: string,
  date: string, // YYYY-MM-DD in local time (Europe/Paris)
) {
  await requireRole("owner");
  const admin = createAdminClient();
  // Build day range in UTC from Europe/Paris midnight boundaries
  const dayStart = new Date(`${date}T00:00:00+01:00`);
  const dayEnd = new Date(`${date}T23:59:59+01:00`);
  const { data } = await admin
    .from("bookings")
    .select("start_at, end_at")
    .eq("barber_id", barberId)
    .in("status", ["pending", "confirmed"])
    .gte("start_at", dayStart.toISOString())
    .lte("start_at", dayEnd.toISOString());
  return data ?? [];
}

export async function upsertSalonSettings(data: {
  id: string;
  name?: string;
  address?: string;
  phone?: string;
  cancellationWindowHours?: number;
  openingHours?: Record<string, { open: string; close: string }>;
}) {
  await requireRole("owner");
  const admin = createAdminClient();
  await admin
    .from("salons")
    .update({
      ...(data.name !== undefined && { name: data.name }),
      ...(data.address !== undefined && { address: data.address }),
      ...(data.phone !== undefined && { phone: data.phone }),
      ...(data.cancellationWindowHours !== undefined && {
        cancellation_window_hours: data.cancellationWindowHours,
      }),
      ...(data.openingHours !== undefined && {
        opening_hours: data.openingHours,
      }),
    })
    .eq("id", data.id);
  revalidatePath("/admin");
  return { success: true };
}

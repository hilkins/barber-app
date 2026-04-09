import { createAdminClient } from "@/lib/db/client";
import { sendEmail } from "@/lib/email/client";
import { bookingConfirmationTemplate } from "@/lib/email/templates/booking-confirmation";
import { NextRequest, NextResponse } from "next/server";
import { addDays, format } from "date-fns";
import { fr } from "date-fns/locale";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { status, id: checkoutId } = body;
  if (!checkoutId)
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const admin = createAdminClient();

  if (status === "AUTHORIZED") {
    const { data: booking } = await admin
      .from("bookings")
      .select(
        "*, users!client_id(full_name, email), barbers(users(full_name)), services(name)",
      )
      .eq("sumup_checkout_id", checkoutId)
      .single();

    if (booking) {
      await admin
        .from("bookings")
        .update({
          status: "confirmed",
          sumup_checkout_id: checkoutId,
          sumup_auth_expires_at: addDays(new Date(), 7).toISOString(),
        })
        .eq("id", booking.id);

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
    }
  }

  return NextResponse.json({ received: true });
}

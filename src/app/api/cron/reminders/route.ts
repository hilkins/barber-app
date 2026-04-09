import { createAdminClient } from "@/lib/db/client";
import { sendEmail } from "@/lib/email/client";
import { bookingReminderTemplate } from "@/lib/email/templates/booking-reminder";
import { getSmsProvider } from "@/lib/sms/factory";
import { NextRequest, NextResponse } from "next/server";
import { format, startOfDay, endOfDay, addDays } from "date-fns";
import { fr } from "date-fns/locale";

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();

  const tomorrow = addDays(new Date(), 1);
  const from = startOfDay(tomorrow).toISOString();
  const to = endOfDay(tomorrow).toISOString();

  const result = await admin
    .from("bookings")
    .select(
      "id, start_at, guest_email, sms_reminder_sent, " +
        "users!client_id(full_name, email, phone, sms_opt_in), " +
        "barbers(users(full_name)), " +
        "services(name)",
    )
    .eq("status", "confirmed")
    .eq("sms_reminder_sent", false)
    .gte("start_at", from)
    .lte("start_at", to)
    .order("start_at");

  if (result.error) {
    console.error("[cron/reminders] query error", result.error.message);
    return NextResponse.json({ error: result.error.message }, { status: 500 });
  }

  const bookings: any[] = result.data ?? [];
  const sms = getSmsProvider();
  let emailsSent = 0;
  let smsSent = 0;
  const errors: string[] = [];

  for (const booking of bookings) {
    const client = booking.users;
    const email = client?.email ?? booking.guest_email;
    const clientName = client?.full_name ?? "Client";
    const barberName = booking.barbers?.users?.full_name ?? "Votre coiffeur";
    const serviceName = booking.services?.name ?? "";
    const startAt = new Date(booking.start_at);
    const date = format(startAt, "d MMMM yyyy", { locale: fr });
    const time = format(startAt, "HH:mm");

    // Email (always, no opt-in required)
    if (email) {
      const { subject, html } = bookingReminderTemplate({
        clientName,
        barberName,
        serviceName,
        date,
        time,
      });
      const result = await sendEmail({
        to: { email },
        subject,
        htmlContent: html,
      }).catch((e) => ({ error: e.message }));
      if ((result as any)?.error) {
        errors.push(`email ${booking.id}: ${(result as any).error}`);
      } else {
        emailsSent++;
      }
    }

    // SMS — only if user has opted in
    if (client?.sms_opt_in && client?.phone) {
      const message =
        `Rappel RDV demain à ${time} — ${serviceName} avec ${barberName}. ` +
        `En cas d'empêchement, annulez dès que possible.`;
      const result = await sms.sendSms(client.phone, message);
      if (!result.success) {
        errors.push(`sms ${booking.id}: ${result.error}`);
      } else {
        smsSent++;
        // Log to sms_logs
        await admin.from("sms_logs").insert({
          booking_id: booking.id,
          phone_hash: hashPhone(client.phone),
          provider: process.env.SMS_PROVIDER ?? "brevo",
          message_id: result.messageId ?? null,
          status: "sent",
        });
      }
    }

    // Mark reminder sent (idempotency guard)
    await admin
      .from("bookings")
      .update({ sms_reminder_sent: true })
      .eq("id", booking.id);
  }

  console.log(
    `[cron/reminders] ${bookings.length} bookings processed — ` +
      `${emailsSent} emails, ${smsSent} SMS, ${errors.length} errors`,
  );
  if (errors.length) console.error("[cron/reminders] errors:", errors);

  return NextResponse.json({
    processed: bookings.length,
    emailsSent,
    smsSent,
    errors,
  });
}

function hashPhone(phone: string): string {
  // Simple obfuscation — keep last 4 digits for debugging
  return phone.replace(/.(?=.{4})/g, "*");
}

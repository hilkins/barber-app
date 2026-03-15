import { schedules } from '@trigger.dev/sdk/v3'
import { createAdminClient } from '../src/lib/db/client'
import { sendEmail } from '../src/lib/email/client'
import { bookingReminderTemplate } from '../src/lib/email/templates/booking-reminder'
import { getSmsProvider } from '../src/lib/sms/factory'
import { format, addDays, startOfDay, endOfDay } from 'date-fns'
import { fr } from 'date-fns/locale'
import { createHash } from 'crypto'

export const sendReminders = schedules.task({
  id: 'send-reminders',
  // Run daily at 10:00 UTC
  cron: '0 10 * * *',
  run: async () => {
    const admin = createAdminClient()
    const tomorrow = addDays(new Date(), 1)
    const { data: bookings } = await admin
      .from('bookings')
      .select('id, start_at, guest_email, sms_reminder_sent, users(full_name, email, phone, sms_opt_in), barbers(users(full_name)), services(name)')
      .in('status', ['confirmed'])
      .gte('start_at', startOfDay(tomorrow).toISOString())
      .lte('start_at', endOfDay(tomorrow).toISOString())

    for (const booking of bookings ?? []) {
      const user = (booking.users as any)
      const email = user?.email ?? booking.guest_email
      const startAt = new Date(booking.start_at)
      const date = format(startAt, 'd MMMM yyyy', { locale: fr })
      const time = format(startAt, 'HH:mm')

      if (email) {
        const { subject, html } = bookingReminderTemplate({
          clientName: user?.full_name ?? 'Client',
          barberName: (booking.barbers as any)?.users?.full_name ?? 'Coiffeur',
          serviceName: (booking.services as any)?.name ?? '',
          date,
          time,
        })
        await sendEmail({ to: { email }, subject, htmlContent: html }).catch(console.error)
      }

      // SMS opt-in only
      if (user?.sms_opt_in && user?.phone && !booking.sms_reminder_sent) {
        const sms = getSmsProvider()
        const message = `Rappel: RDV demain ${time} au salon. ${(booking.services as any)?.name ?? ''}`
        const result = await sms.sendSms(user.phone, message)

        const phoneHash = createHash('sha256').update(user.phone).digest('hex')
        await admin.from('sms_logs').insert({
          booking_id: booking.id,
          phone_hash: phoneHash,
          provider: process.env.SMS_PROVIDER ?? 'brevo',
          message_id: result.messageId ?? null,
          status: result.success ? 'sent' : 'failed',
          error: result.error ?? null,
        })

        if (result.success) {
          await admin.from('bookings').update({ sms_reminder_sent: true }).eq('id', booking.id)
        }
      }
    }

    return { processed: (bookings ?? []).length }
  },
})

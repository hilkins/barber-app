import { schedules } from '@trigger.dev/sdk/v3'
import { createAdminClient } from '../src/lib/db/client'
import { addHours } from 'date-fns'

export const checkSumupExpiry = schedules.task({
  id: 'check-sumup-expiry',
  // Daily at 08:00 UTC
  cron: '0 8 * * *',
  run: async () => {
    const admin = createAdminClient()
    // Find confirmed bookings where SumUp auth expires within 48h
    const threshold = addHours(new Date(), 48).toISOString()
    const { data } = await admin
      .from('bookings')
      .select('id, start_at, sumup_auth_expires_at, barbers(users(email))')
      .eq('status', 'confirmed')
      .not('sumup_auth_expires_at', 'is', null)
      .lt('sumup_auth_expires_at', threshold)

    // Log to console (in production, this would trigger an alert to the salon owner)
    for (const b of data ?? []) {
      console.warn(`[SumUp expiry] Booking ${b.id} auth expires at ${b.sumup_auth_expires_at}`)
    }

    return { expiring: (data ?? []).length }
  },
})

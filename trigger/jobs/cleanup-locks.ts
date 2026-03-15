import { schedules } from '@trigger.dev/sdk/v3'
import { createAdminClient } from '../src/lib/db/client'

export const cleanupLocks = schedules.task({
  id: 'cleanup-locks',
  // Every 5 minutes
  cron: '*/5 * * * *',
  run: async () => {
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('bookings')
      .update({ status: 'cancelled', cancellation_reason: 'lock_expired' })
      .eq('status', 'pending')
      .lt('lock_expires_at', new Date().toISOString())
      .select('id')

    return { released: (data ?? []).length }
  },
})

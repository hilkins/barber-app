'use server'

import { createAdminClient } from '@/lib/db/client'
import { requireAuth } from '@/lib/auth/session'
import { revalidatePath } from 'next/cache'

export async function updateProfile(data: { phone?: string; smsOptIn?: boolean }) {
  const user = await requireAuth()
  const admin = createAdminClient()
  await admin.from('users').update({
    ...(data.phone !== undefined && { phone: data.phone }),
    ...(data.smsOptIn !== undefined && { sms_opt_in: data.smsOptIn }),
  }).eq('id', user.id)
  revalidatePath('/account')
  return { success: true }
}

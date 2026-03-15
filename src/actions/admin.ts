'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'

export async function upsertBarber(data: {
  userId: string
  salonId: string
  bio?: string
  photoUrl?: string
  isActive?: boolean
  id?: string
}) {
  await requireRole('owner')
  const admin = createAdminClient()
  if (data.id) {
    await admin.from('barbers').update({
      bio: data.bio ?? null,
      photo_url: data.photoUrl ?? null,
      is_active: data.isActive ?? true,
    }).eq('id', data.id)
  } else {
    await admin.from('barbers').insert({
      user_id: data.userId,
      salon_id: data.salonId,
      bio: data.bio ?? null,
      photo_url: data.photoUrl ?? null,
      is_active: data.isActive ?? true,
    })
    // Add barber role to user
    const { data: user } = await admin.from('users').select('roles').eq('id', data.userId).single()
    if (user && !user.roles.includes('barber')) {
      await admin.from('users').update({ roles: [...user.roles, 'barber'] }).eq('id', data.userId)
    }
  }
  revalidatePath('/admin/barbers')
  return { success: true }
}

export async function deleteBarber(id: string) {
  await requireRole('owner')
  const admin = createAdminClient()
  await admin.from('barbers').delete().eq('id', id)
  revalidatePath('/admin/barbers')
  return { success: true }
}

export async function upsertService(data: {
  salonId: string
  name: string
  durationMin: number
  priceCents: number
  isActive?: boolean
  id?: string
}) {
  await requireRole('owner')
  const admin = createAdminClient()
  const payload = {
    salon_id: data.salonId,
    name: data.name,
    duration_min: data.durationMin,
    price_cents: data.priceCents,
    is_active: data.isActive ?? true,
  }
  if (data.id) {
    await admin.from('services').update(payload).eq('id', data.id)
  } else {
    await admin.from('services').insert(payload)
  }
  revalidatePath('/admin/services')
  return { success: true }
}

export async function deleteService(id: string) {
  await requireRole('owner')
  const admin = createAdminClient()
  await admin.from('services').delete().eq('id', id)
  revalidatePath('/admin/services')
  return { success: true }
}

export async function upsertLoyaltyReward(data: {
  salonId: string
  stampsRequired: number
  rewardDescription: string
  isActive?: boolean
  id?: string
}) {
  await requireRole('owner')
  const admin = createAdminClient()
  const payload = {
    salon_id: data.salonId,
    stamps_required: data.stampsRequired,
    reward_description: data.rewardDescription,
    is_active: data.isActive ?? true,
  }
  if (data.id) {
    await admin.from('loyalty_rewards').update(payload).eq('id', data.id)
  } else {
    await admin.from('loyalty_rewards').insert(payload)
  }
  revalidatePath('/admin/loyalty-rewards')
  return { success: true }
}

export async function deleteLoyaltyReward(id: string) {
  await requireRole('owner')
  const admin = createAdminClient()
  await admin.from('loyalty_rewards').delete().eq('id', id)
  revalidatePath('/admin/loyalty-rewards')
  return { success: true }
}

export async function upsertSalonSettings(data: {
  id: string
  name?: string
  address?: string
  phone?: string
  cancellationWindowHours?: number
}) {
  await requireRole('owner')
  const admin = createAdminClient()
  await admin.from('salons').update({
    ...(data.name !== undefined && { name: data.name }),
    ...(data.address !== undefined && { address: data.address }),
    ...(data.phone !== undefined && { phone: data.phone }),
    ...(data.cancellationWindowHours !== undefined && { cancellation_window_hours: data.cancellationWindowHours }),
  }).eq('id', data.id)
  revalidatePath('/admin/settings')
  return { success: true }
}

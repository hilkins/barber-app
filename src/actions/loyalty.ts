'use server'

import { createAdminClient } from '@/lib/db/client'
import { requireAuth } from '@/lib/auth/session'

export async function getLoyaltyCard(salonId: string) {
  const user = await requireAuth()
  const admin = createAdminClient()
  const { data } = await admin.from('loyalty_cards')
    .select('*')
    .eq('client_id', user.id)
    .eq('salon_id', salonId)
    .single()
  return data
}

export async function getAvailableRewards(salonId: string) {
  const admin = createAdminClient()
  const { data } = await admin.from('loyalty_rewards')
    .select('*')
    .eq('salon_id', salonId)
    .eq('is_active', true)
    .order('stamps_required')
  return data ?? []
}

export async function redeemReward(loyaltyCardId: string, rewardId: string, bookingId: string) {
  const user = await requireAuth()
  const admin = createAdminClient()

  const { data: card } = await admin.from('loyalty_cards')
    .select('stamp_count, client_id')
    .eq('id', loyaltyCardId)
    .single()
  if (!card || card.client_id !== user.id) return { error: 'Non autorisé' }

  const { data: reward } = await admin.from('loyalty_rewards')
    .select('stamps_required')
    .eq('id', rewardId)
    .single()
  if (!reward) return { error: 'Récompense introuvable' }
  if (card.stamp_count < reward.stamps_required) return { error: 'Pas assez de tampons' }

  await admin.from('loyalty_redemptions').insert({
    loyalty_card_id: loyaltyCardId,
    booking_id: bookingId,
    reward_id: rewardId,
    validated_by: user.id,
  })

  await admin.from('loyalty_cards').update({
    stamp_count: card.stamp_count - reward.stamps_required,
  }).eq('id', loyaltyCardId)

  return { success: true }
}

import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import LoyaltyRewardsSection from '@/components/admin/LoyaltyRewardsSection'

export default async function LoyaltyRewardsPage() {
  await requireRole('owner')
  const admin = createAdminClient()

  const { data: salons } = await admin.from('salons').select('id').limit(1)
  const salon = salons?.[0]

  const { data: rewards } = await admin
    .from('loyalty_rewards')
    .select('id, stamps_required, reward_description, is_active')
    .eq('salon_id', salon?.id ?? '')
    .order('stamps_required')

  return (
    <LoyaltyRewardsSection
      salonId={salon?.id ?? ''}
      rewards={rewards ?? []}
    />
  )
}

import { requireAuth } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/db/client'
import StampCard from '@/components/StampCard'

const SALON_ID = process.env.NEXT_PUBLIC_SALON_ID ?? ''

export default async function LoyaltyPage() {
  const user = await requireAuth()
  const admin = createAdminClient()

  const [{ data: card }, { data: rewards }, { data: redemptions }] = await Promise.all([
    admin.from('loyalty_cards').select('*').eq('client_id', user.id).eq('salon_id', SALON_ID).single(),
    admin.from('loyalty_rewards').select('*').eq('salon_id', SALON_ID).eq('is_active', true).order('stamps_required'),
    admin.from('loyalty_redemptions')
      .select('*, loyalty_rewards(reward_description), bookings(start_at)')
      .eq('loyalty_card_id', (await admin.from('loyalty_cards').select('id').eq('client_id', user.id).eq('salon_id', SALON_ID).single()).data?.id ?? '')
      .order('redeemed_at', { ascending: false })
      .limit(5),
  ])

  const mainReward = rewards?.[0]

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Ma carte fidélité</h1>
      {mainReward ? (
        <StampCard
          stampsEarned={card?.stamp_count ?? 0}
          stampsRequired={mainReward.stamps_required}
          rewardDescription={mainReward.reward_description}
        />
      ) : (
        <p className="text-gray-500">Aucune récompense configurée pour le moment.</p>
      )}
      <div className="mt-6 text-sm text-gray-500">
        Total de visites : <strong>{card?.total_visits ?? 0}</strong>
      </div>
      {(redemptions ?? []).length > 0 && (
        <div className="mt-8">
          <h2 className="font-semibold mb-3">Récompenses utilisées</h2>
          <div className="space-y-2">
            {(redemptions ?? []).map((r: any) => (
              <div key={r.id} className="bg-white rounded-lg border p-3 text-sm flex justify-between">
                <span>{r.loyalty_rewards?.reward_description}</span>
                <span className="text-gray-400">{new Date(r.redeemed_at).toLocaleDateString('fr-FR')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

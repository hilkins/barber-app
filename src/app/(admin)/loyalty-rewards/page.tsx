import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'

export default async function LoyaltyRewardsPage() {
  await requireRole('owner')
  const admin = createAdminClient()

  const { data: salons } = await admin.from('salons').select('id').limit(1)
  const salon = salons?.[0]

  const { data: rewards } = await admin.from('loyalty_rewards')
    .select('id, stamps_required, reward_description, is_active')
    .eq('salon_id', salon?.id ?? '')
    .order('stamps_required')

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Récompenses fidélité</h1>
      <div className="space-y-3">
        {(rewards ?? []).map((r: any) => (
          <div key={r.id} className="bg-white rounded-lg border p-4 flex justify-between items-center">
            <div>
              <div className="font-medium">{r.reward_description}</div>
              <div className="text-sm text-gray-500">{r.stamps_required} tampons requis</div>
            </div>
            <span className={`text-xs px-2 py-1 rounded-full ${r.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
              {r.is_active ? 'Actif' : 'Inactif'}
            </span>
          </div>
        ))}
        {(rewards ?? []).length === 0 && (
          <div className="text-center py-8 text-gray-400">Aucune récompense configurée</div>
        )}
      </div>
    </div>
  )
}

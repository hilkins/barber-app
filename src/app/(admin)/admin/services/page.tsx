import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'

export default async function AdminServicesPage() {
  await requireRole('owner')
  const admin = createAdminClient()

  // Get salon for owner
  const { data: salons } = await admin.from('salons').select('id, name').limit(1)
  const salon = salons?.[0]

  const { data: services } = await admin.from('services')
    .select('id, name, duration_min, price_cents, is_active')
    .eq('salon_id', salon?.id ?? '')
    .order('name')

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Prestations</h1>
      <div className="space-y-3">
        {(services ?? []).map((s: any) => (
          <div key={s.id} className="bg-white rounded-lg border p-4 flex justify-between items-center">
            <div>
              <div className="font-medium">{s.name}</div>
              <div className="text-sm text-gray-500">{s.duration_min} min · {(s.price_cents / 100).toFixed(2)} €</div>
            </div>
            <span className={`text-xs px-2 py-1 rounded-full ${s.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
              {s.is_active ? 'Actif' : 'Inactif'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

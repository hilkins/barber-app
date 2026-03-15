import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'

export default async function AdminSettingsPage() {
  await requireRole('owner')
  const admin = createAdminClient()

  const { data: salons } = await admin.from('salons').select('*').limit(1)
  const salon = salons?.[0]

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Paramètres du salon</h1>
      <div className="bg-white rounded-lg border p-6 space-y-4">
        <div>
          <div className="text-sm text-gray-500">Nom du salon</div>
          <div className="font-medium">{salon?.name ?? '—'}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Adresse</div>
          <div className="font-medium">{salon?.address ?? '—'}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Téléphone</div>
          <div className="font-medium">{salon?.phone ?? '—'}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Délai annulation gratuite</div>
          <div className="font-medium">{salon?.cancellation_window_hours ?? 24}h</div>
        </div>
      </div>
    </div>
  )
}

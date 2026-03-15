import { requireAuth } from '@/lib/auth/session'

export default async function AccountPage() {
  const user = await requireAuth()

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Mon compte</h1>
      <div className="bg-white rounded-lg border p-6 space-y-4">
        <div>
          <div className="text-sm text-gray-500">Nom</div>
          <div className="font-medium">{user.full_name ?? '—'}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Email</div>
          <div className="font-medium">{user.email}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Téléphone</div>
          <div className="font-medium">{user.phone ?? '—'}</div>
        </div>
        <div>
          <div className="text-sm text-gray-500">Rappels SMS</div>
          <div className="font-medium">{user.sms_opt_in ? 'Activés' : 'Désactivés'}</div>
        </div>
      </div>
    </div>
  )
}

import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'

export default async function AdminDashboard() {
  const user = await requireRole('owner')
  const admin = createAdminClient()

  const [
    { count: totalBookings },
    { count: totalClients },
    { count: activeBarbers },
  ] = await Promise.all([
    admin.from('bookings').select('*', { count: 'exact', head: true }),
    admin.from('users').select('*', { count: 'exact', head: true }),
    admin.from('barbers').select('*', { count: 'exact', head: true }).eq('is_active', true),
  ])

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard Admin</h1>
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-lg border p-6">
          <div className="text-3xl font-bold">{totalBookings ?? 0}</div>
          <div className="text-gray-500 text-sm mt-1">Réservations totales</div>
        </div>
        <div className="bg-white rounded-lg border p-6">
          <div className="text-3xl font-bold">{totalClients ?? 0}</div>
          <div className="text-gray-500 text-sm mt-1">Clients</div>
        </div>
        <div className="bg-white rounded-lg border p-6">
          <div className="text-3xl font-bold">{activeBarbers ?? 0}</div>
          <div className="text-gray-500 text-sm mt-1">Coiffeurs actifs</div>
        </div>
      </div>
    </div>
  )
}

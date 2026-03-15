import { requireAuth } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/db/client'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'

export default async function HistoryPage() {
  const user = await requireAuth()
  const admin = createAdminClient()

  const { data: bookings } = await admin.from('bookings')
    .select('id, start_at, status, barbers(users(full_name)), services(name, price_cents)')
    .eq('client_id', user.id)
    .order('start_at', { ascending: false })
    .limit(20)

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Mes réservations</h1>
      {(bookings ?? []).length === 0 ? (
        <p className="text-gray-500">Aucune réservation pour le moment.</p>
      ) : (
        <div className="space-y-3">
          {(bookings ?? []).map((b: any) => (
            <div key={b.id} className="bg-white rounded-lg border p-4">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-medium">{b.services?.name}</div>
                  <div className="text-sm text-gray-500">{b.barbers?.users?.full_name}</div>
                  <div className="text-sm text-gray-400 mt-1">
                    {format(parseISO(b.start_at), 'd MMMM yyyy à HH:mm', { locale: fr })}
                  </div>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full ${b.status === 'confirmed' ? 'bg-green-100 text-green-700' : b.status === 'completed' ? 'bg-gray-100 text-gray-600' : b.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>
                  {b.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

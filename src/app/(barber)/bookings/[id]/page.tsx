import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Badge } from '@/components/ui/badge'

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole('barber')
  const { id } = await params
  const admin = createAdminClient()

  const { data: booking } = await admin.from('bookings')
    .select('*, users(full_name, email, phone), barbers(users(full_name)), services(name, price_cents)')
    .eq('id', id).single()

  if (!booking) return <div>Réservation introuvable</div>

  const startAt = parseISO(booking.start_at)

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold mb-6">Détail de la réservation</h1>
      <div className="bg-white rounded-lg border p-6 space-y-4">
        <div className="flex justify-between">
          <span className="text-gray-500">Client</span>
          <span className="font-medium">{(booking.users as any)?.full_name ?? booking.guest_email ?? '—'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Prestation</span>
          <span className="font-medium">{(booking.services as any)?.name}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Date</span>
          <span className="font-medium">{format(startAt, 'd MMMM yyyy à HH:mm', { locale: fr })}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Statut</span>
          <span className="font-medium">{booking.status}</span>
        </div>
        {booking.cancellation_reason && (
          <div className="flex justify-between">
            <span className="text-gray-500">Motif annulation</span>
            <span className="font-medium">{booking.cancellation_reason}</span>
          </div>
        )}
      </div>
    </div>
  )
}

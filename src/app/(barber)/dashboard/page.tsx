import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import AgendaWeekView from '@/components/AgendaWeekView'
import { startOfWeek, endOfWeek, addDays } from 'date-fns'

export default async function BarberDashboard() {
  const user = await requireRole('barber')
  const admin = createAdminClient()

  const { data: barber } = await admin.from('barbers').select('id').eq('user_id', user.id).single()
  if (!barber) return <div>Profil coiffeur introuvable</div>

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 })

  const { data: bookings } = await admin.from('bookings')
    .select('id, start_at, end_at, status, guest_email, users(full_name, email), services(name)')
    .eq('barber_id', barber.id)
    .gte('start_at', weekStart.toISOString())
    .lte('start_at', weekEnd.toISOString())
    .order('start_at')

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Mon agenda</h1>
      <AgendaWeekView bookings={(bookings ?? []) as any} weekStart={weekStart} />
    </div>
  )
}

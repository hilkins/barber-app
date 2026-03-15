import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import AvailabilityCalendar from '@/components/AvailabilityCalendar'

export default async function AvailabilityPage() {
  const user = await requireRole('barber')
  const admin = createAdminClient()

  const { data: barber } = await admin.from('barbers').select('id').eq('user_id', user.id).single()
  if (!barber) return <div>Profil coiffeur introuvable</div>

  const { data: availabilities } = await admin.from('availabilities')
    .select('id, day_of_week, start_time, end_time')
    .eq('barber_id', barber.id)
    .order('day_of_week')

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Mes disponibilités</h1>
      <AvailabilityCalendar barberId={barber.id} availabilities={(availabilities ?? []) as any} />
    </div>
  )
}

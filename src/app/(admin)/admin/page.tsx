import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import AdminTabs from '@/components/admin/AdminTabs'

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  await requireRole('owner')
  const admin = createAdminClient()
  const { tab } = await searchParams

  const { data: salon } = await admin.from('salons').select('id, name, address, phone, cancellation_window_hours').limit(1).single()
  const salonId = salon?.id ?? ''

  const [
    { count: totalBookings },
    { count: totalClients },
    { count: activeBarbers },
    { data: barbers },
    { data: allUsers },
    { data: services },
    { data: rewards },
  ] = await Promise.all([
    admin.from('bookings').select('*', { count: 'exact', head: true }),
    admin.from('users').select('*', { count: 'exact', head: true }),
    admin.from('barbers').select('*', { count: 'exact', head: true }).eq('is_active', true),
    admin.from('barbers').select('id, bio, is_active, user_id, users(full_name, email)').order('created_at'),
    admin.from('users').select('id, email, full_name'),
    admin.from('services').select('id, name, duration_min, price_cents, is_active').eq('salon_id', salonId).order('name'),
    admin.from('loyalty_rewards').select('id, stamps_required, reward_description, is_active').eq('salon_id', salonId).order('stamps_required'),
  ])

  const barberUserIds = new Set((barbers ?? []).map((b: any) => b.user_id))
  const nonBarberUsers = (allUsers ?? []).filter((u: any) => !barberUserIds.has(u.id))

  return (
    <AdminTabs
      defaultTab={tab ?? 'planning'}
      stats={{
        totalBookings: totalBookings ?? 0,
        totalClients: totalClients ?? 0,
        activeBarbers: activeBarbers ?? 0,
      }}
      salonId={salonId}
      barbers={(barbers ?? []) as any}
      nonBarberUsers={nonBarberUsers as any}
      services={(services ?? []) as any}
      rewards={(rewards ?? []) as any}
      salon={{
        id: salonId,
        name: salon?.name ?? null,
        address: salon?.address ?? null,
        phone: salon?.phone ?? null,
        cancellation_window_hours: salon?.cancellation_window_hours ?? 24,
      }}
    />
  )
}

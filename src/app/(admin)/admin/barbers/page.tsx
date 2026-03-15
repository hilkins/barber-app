import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import BarbersSection from '@/components/admin/BarbersSection'

export default async function AdminBarbersPage() {
  await requireRole('owner')
  const admin = createAdminClient()

  const [{ data: barbers }, { data: salon }, { data: allUsers }] = await Promise.all([
    admin
      .from('barbers')
      .select('id, bio, is_active, user_id, users(full_name, email)')
      .order('created_at'),
    admin.from('salons').select('id').limit(1).single(),
    admin.from('users').select('id, email, full_name'),
  ])

  const barberUserIds = new Set((barbers ?? []).map((b: any) => b.user_id))
  const nonBarberUsers = (allUsers ?? []).filter((u: any) => !barberUserIds.has(u.id))

  return (
    <BarbersSection
      salonId={salon?.id ?? ''}
      barbers={(barbers ?? []) as any}
      nonBarberUsers={nonBarberUsers as any}
    />
  )
}

import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import ServicesSection from '@/components/admin/ServicesSection'

export default async function AdminServicesPage() {
  await requireRole('owner')
  const admin = createAdminClient()

  const { data: salons } = await admin.from('salons').select('id, name').limit(1)
  const salon = salons?.[0]

  const { data: services } = await admin
    .from('services')
    .select('id, name, duration_min, price_cents, is_active')
    .eq('salon_id', salon?.id ?? '')
    .order('name')

  return (
    <ServicesSection
      salonId={salon?.id ?? ''}
      services={services ?? []}
    />
  )
}

import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import { Button } from '@/components/ui/button'
import BarberEditForm from '@/components/admin/BarberEditForm'

type Props = {
  params: Promise<{ id: string }>
}

export default async function AdminBarberEditPage({ params }: Props) {
  await requireRole('owner')
  const { id } = await params
  const admin = createAdminClient()

  const [{ data: barber }, { data: salon }] = await Promise.all([
    admin.from('barbers').select('id, bio, is_active, user_id, salon_id, users(full_name, email)').eq('id', id).single(),
    admin.from('salons').select('id').limit(1).single(),
  ])

  if (!barber) notFound()

  const [{ data: allServices }, { data: assignedServices }] = await Promise.all([
    admin.from('services').select('id, name').eq('salon_id', salon?.id ?? '').eq('is_active', true).order('name'),
    admin.from('barber_services').select('service_id').eq('barber_id', id),
  ])

  const assignedIds = (assignedServices ?? []).map((s: any) => s.service_id)

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin">
          <Button variant="outline" size="sm">← Retour</Button>
        </Link>
        <h1 className="text-2xl font-bold">Modifier le coiffeur</h1>
      </div>
      <BarberEditForm
        barber={barber as any}
        allServices={(allServices ?? []) as any}
        assignedServiceIds={assignedIds}
      />
    </div>
  )
}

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

  const { data: barber } = await admin
    .from('barbers')
    .select('id, bio, is_active, user_id, salon_id, users(full_name, email)')
    .eq('id', id)
    .single()

  if (!barber) {
    notFound()
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/barbers">
          <Button variant="outline" size="sm">← Retour</Button>
        </Link>
        <h1 className="text-2xl font-bold">Modifier le coiffeur</h1>
      </div>
      <BarberEditForm barber={barber as any} />
    </div>
  )
}

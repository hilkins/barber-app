import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function AdminBarbersPage() {
  await requireRole('owner')
  const admin = createAdminClient()

  const { data: barbers } = await admin.from('barbers')
    .select('id, bio, is_active, users(full_name, email)')
    .order('created_at')

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Coiffeurs</h1>
      </div>
      <div className="space-y-3">
        {(barbers ?? []).map((b: any) => (
          <div key={b.id} className="bg-white rounded-lg border p-4 flex justify-between items-center">
            <div>
              <div className="font-medium">{b.users?.full_name ?? '—'}</div>
              <div className="text-sm text-gray-500">{b.users?.email}</div>
              {b.bio && <div className="text-sm text-gray-400 mt-1">{b.bio}</div>}
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-xs px-2 py-1 rounded-full ${b.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                {b.is_active ? 'Actif' : 'Inactif'}
              </span>
              <Link href={`/admin/barbers/${b.id}`}>
                <Button variant="outline" size="sm">Modifier</Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

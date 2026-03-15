import { createAdminClient } from '@/lib/db/client'
import Link from 'next/link'

export default async function BarbersPage() {
  const admin = createAdminClient()
  const { data: barbers } = await admin.from('barbers')
    .select('id, bio, photo_url, users(full_name)')
    .eq('is_active', true)
    .order('created_at')

  return (
    <main className="max-w-5xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8">Notre équipe</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {(barbers ?? []).map((b: any) => (
          <Link key={b.id} href={`/barbers/${b.id}`} className="group bg-white rounded-xl border p-6 hover:shadow-md transition-shadow">
            <div className="w-20 h-20 rounded-full bg-gray-100 mb-4 overflow-hidden">
              {b.photo_url && <img src={b.photo_url} alt={b.users?.full_name ?? ''} className="w-full h-full object-cover" />}
            </div>
            <h2 className="font-semibold text-lg group-hover:underline">{b.users?.full_name ?? 'Coiffeur'}</h2>
            {b.bio && <p className="text-gray-500 text-sm mt-2">{b.bio}</p>}
            <span className="text-sm text-blue-600 mt-3 inline-block">Voir le profil →</span>
          </Link>
        ))}
      </div>
    </main>
  )
}

import { createAdminClient } from '@/lib/db/client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { notFound } from 'next/navigation'

export default async function BarberProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const admin = createAdminClient()

  const [{ data: barber }, { data: barberServices }] = await Promise.all([
    admin.from('barbers')
      .select('id, bio, photo_url, users(full_name)')
      .eq('id', id)
      .eq('is_active', true)
      .single(),
    admin.from('barber_services')
      .select('services(id, name, duration_min, price_cents)')
      .eq('barber_id', id),
  ])

  if (!barber) notFound()

  const services = (barberServices ?? []).map((bs: any) => bs.services).filter(Boolean)

  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <div className="flex items-start gap-6 mb-8">
        <div className="w-24 h-24 rounded-full bg-gray-100 overflow-hidden flex-shrink-0">
          {(barber as any).photo_url && (
            <img src={(barber as any).photo_url} alt="" className="w-full h-full object-cover" />
          )}
        </div>
        <div>
          <h1 className="text-3xl font-bold">{(barber as any).users?.full_name ?? 'Coiffeur'}</h1>
          {(barber as any).bio && <p className="text-gray-500 mt-2">{(barber as any).bio}</p>}
        </div>
      </div>

      {services.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">Prestations</h2>
          <div className="space-y-3">
            {services.map((s: any) => (
              <div key={s.id} className="bg-white rounded-lg border p-4 flex justify-between items-center">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-sm text-gray-500">{s.duration_min} min</div>
                </div>
                <div className="font-semibold">{(s.price_cents / 100).toFixed(2)} €</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Link href={`/booking?barberId=${id}`}>
        <Button className="w-full" size="lg">Réserver avec ce coiffeur</Button>
      </Link>
    </main>
  )
}

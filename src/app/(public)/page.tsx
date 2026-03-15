import { createAdminClient } from '@/lib/db/client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function LandingPage() {
  const admin = createAdminClient()
  const { data: barbers } = await admin.from('barbers')
    .select('id, bio, photo_url, users(full_name)')
    .eq('is_active', true)
    .limit(3)

  return (
    <main>
      {/* Hero */}
      <section className="bg-black text-white py-24 px-4 text-center">
        <h1 className="text-5xl font-bold mb-4">Votre salon de coiffure</h1>
        <p className="text-xl text-gray-300 mb-8">Réservez en ligne, facilement et rapidement.</p>
        <Link href="/booking">
          <Button className="bg-white text-black hover:bg-gray-100 text-lg px-8 py-3 h-auto">
            Prendre rendez-vous
          </Button>
        </Link>
      </section>

      {/* Barbers preview */}
      {(barbers ?? []).length > 0 && (
        <section className="max-w-5xl mx-auto px-4 py-16">
          <h2 className="text-3xl font-bold text-center mb-10">Notre équipe</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {(barbers ?? []).map((b: any) => (
              <Link key={b.id} href={`/barbers/${b.id}`} className="group text-center">
                <div className="w-24 h-24 rounded-full bg-gray-200 mx-auto mb-4 overflow-hidden">
                  {b.photo_url && <img src={b.photo_url} alt={b.users?.full_name ?? ''} className="w-full h-full object-cover" />}
                </div>
                <h3 className="font-semibold group-hover:underline">{b.users?.full_name ?? 'Coiffeur'}</h3>
                {b.bio && <p className="text-gray-500 text-sm mt-1">{b.bio}</p>}
              </Link>
            ))}
          </div>
          <div className="text-center mt-8">
            <Link href="/barbers" className="text-gray-600 underline text-sm">Voir tous nos coiffeurs</Link>
          </div>
        </section>
      )}

      {/* Features */}
      <section className="bg-gray-50 py-16 px-4">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
          <div>
            <div className="text-4xl mb-3">📅</div>
            <h3 className="font-semibold mb-2">Réservation en ligne</h3>
            <p className="text-gray-500 text-sm">Choisissez votre coiffeur, prestation et créneau en quelques clics.</p>
          </div>
          <div>
            <div className="text-4xl mb-3">🎯</div>
            <h3 className="font-semibold mb-2">Carte fidélité</h3>
            <p className="text-gray-500 text-sm">Cumulez des tampons à chaque visite et obtenez des récompenses.</p>
          </div>
          <div>
            <div className="text-4xl mb-3">🔔</div>
            <h3 className="font-semibold mb-2">Rappels automatiques</h3>
            <p className="text-gray-500 text-sm">Recevez un rappel par email la veille de votre rendez-vous.</p>
          </div>
        </div>
      </section>
    </main>
  )
}

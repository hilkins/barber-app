import BookingTunnel from '@/components/BookingTunnel'

// Default salonId — in production, this would be from env or a single salon config
const SALON_ID = process.env.NEXT_PUBLIC_SALON_ID ?? ''

export default function BookingPage() {
  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-2xl mx-auto px-4">
        <h1 className="text-3xl font-bold text-center mb-8">Réserver un rendez-vous</h1>
        <BookingTunnel salonId={SALON_ID} />
      </div>
    </main>
  )
}

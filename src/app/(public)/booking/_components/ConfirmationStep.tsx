import type { BookingState } from '@/components/BookingTunnel'
import { CheckCircle } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function ConfirmationStep({ state }: { state: BookingState }) {
  return (
    <div className="text-center py-8">
      <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
      <h2 className="text-2xl font-bold mb-2">Réservation confirmée !</h2>
      <p className="text-gray-500 mb-6">Un email de confirmation vous a été envoyé.</p>
      <div className="bg-gray-50 rounded-lg p-4 text-left mb-6 text-sm">
        <div className="flex justify-between py-2 border-b border-gray-100">
          <span className="text-gray-500">Coiffeur</span>
          <span className="font-medium">{state.barberName}</span>
        </div>
        <div className="flex justify-between py-2 border-b border-gray-100">
          <span className="text-gray-500">Prestation</span>
          <span className="font-medium">{state.serviceName}</span>
        </div>
        <div className="flex justify-between py-2">
          <span className="text-gray-500">Créneau</span>
          <span className="font-medium">{state.slotDisplay}</span>
        </div>
      </div>
      <Link href="/account?tab=reservations">
        <Button variant="outline" className="w-full">Voir mes réservations</Button>
      </Link>
    </div>
  )
}

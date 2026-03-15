'use client'

import { useState, useEffect } from 'react'
import { createBooking } from '@/actions/booking'
import type { BookingState } from '@/components/BookingTunnel'

interface Props {
  state: BookingState
  onComplete: (bookingId: string, checkoutId: string) => void
}

export default function PaymentStep({ state, onComplete }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const initBooking = async () => {
      if (!state.salonId || !state.barberId || !state.serviceId || !state.startAt) return
      const result = await createBooking({
        salonId: state.salonId,
        barberId: state.barberId,
        serviceId: state.serviceId,
        startAt: state.startAt,
        guestEmail: state.guestEmail,
      })
      if (result.error) {
        setError(result.error)
        setLoading(false)
        return
      }
      if (result.booking) {
        const { id, sumup_checkout_id } = result.booking
        onComplete(id, sumup_checkout_id ?? '')
      }
      setLoading(false)
    }
    initBooking()
  }, [])

  if (loading) return <div className="text-center py-8 text-gray-500">Préparation du paiement...</div>
  if (error) return (
    <div className="text-center py-8">
      <p className="text-red-600 mb-4">{error}</p>
      <p className="text-sm text-gray-500">Veuillez réessayer ou choisir un autre créneau.</p>
    </div>
  )

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Empreinte carte</h2>
      <p className="text-gray-500 text-sm mb-6">Une empreinte bancaire sécurisée est requise pour confirmer votre réservation. Aucun débit ne sera effectué.</p>
      <div id="sumup-card" className="min-h-32 border rounded-lg p-4 bg-gray-50 flex items-center justify-center text-gray-400">
        Widget SumUp (intégration en production via SUMUP_API_KEY)
      </div>
      <p className="text-xs text-gray-400 mt-3 text-center">Votre carte ne sera débitée qu&apos;en cas de no-show</p>
    </div>
  )
}

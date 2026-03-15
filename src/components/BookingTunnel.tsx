'use client'

import { useState } from 'react'
import BarberStep from '@/app/(public)/booking/_components/BarberStep'
import ServiceStep from '@/app/(public)/booking/_components/ServiceStep'
import SlotStep from '@/app/(public)/booking/_components/SlotStep'
import AuthStep from '@/app/(public)/booking/_components/AuthStep'
import PaymentStep from '@/app/(public)/booking/_components/PaymentStep'
import ConfirmationStep from '@/app/(public)/booking/_components/ConfirmationStep'

export interface BookingState {
  salonId: string
  barberId?: string
  barberName?: string
  serviceId?: string
  serviceName?: string
  serviceDurationMin?: number
  servicePriceCents?: number
  startAt?: string
  slotDisplay?: string
  guestEmail?: string
  bookingId?: string
  sumupCheckoutId?: string
}

interface Props { salonId: string }

export default function BookingTunnel({ salonId }: Props) {
  const [step, setStep] = useState(1)
  const [state, setState] = useState<BookingState>({ salonId })

  const update = (patch: Partial<BookingState>) => setState(s => ({ ...s, ...patch }))
  const next = () => setStep(s => s + 1)

  const steps = [
    <BarberStep key={1} salonId={salonId} onSelect={(id, name) => { update({ barberId: id, barberName: name }); next() }} />,
    <ServiceStep key={2} barberId={state.barberId!} onSelect={(id, name, dur, price) => { update({ serviceId: id, serviceName: name, serviceDurationMin: dur, servicePriceCents: price }); next() }} />,
    <SlotStep key={3} barberId={state.barberId!} duration={state.serviceDurationMin!} onSelect={(iso, display) => { update({ startAt: iso, slotDisplay: display }); next() }} />,
    <AuthStep key={4} onContinue={(email) => { update({ guestEmail: email }); next() }} />,
    <PaymentStep key={5} state={state} onComplete={(bookingId, checkoutId) => { update({ bookingId, sumupCheckoutId: checkoutId }); next() }} />,
    <ConfirmationStep key={6} state={state} />,
  ]

  return (
    <div>
      <div className="flex mb-6 gap-1">
        {steps.map((_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-full ${i < step ? 'bg-black' : 'bg-gray-200'}`} />
        ))}
      </div>
      {steps[step - 1]}
    </div>
  )
}

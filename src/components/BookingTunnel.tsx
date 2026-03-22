'use client'

import { useState } from 'react'
import SelectionStep from '@/app/(public)/booking/_components/SelectionStep'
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

const STEP_LABELS = ['Sélection', 'Identification', 'Confirmation']

export default function BookingTunnel({ salonId }: Props) {
  const [step, setStep] = useState(1)
  const [state, setState] = useState<BookingState>({ salonId })

  const update = (patch: Partial<BookingState>) => setState(s => ({ ...s, ...patch }))
  const next = () => setStep(s => s + 1)

  const progressStep = state.bookingId ? 3 : step

  return (
    <div>
      {/* Progress bar */}
      <div className="flex gap-1 mb-6">
        {STEP_LABELS.map((_, i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full ${i < progressStep ? 'bg-black' : 'bg-gray-200'}`}
          />
        ))}
      </div>

      {/* Steps */}
      {!state.bookingId && step === 1 && (
        <SelectionStep
          salonId={salonId}
          onSelect={(sel) => { update(sel); next() }}
        />
      )}
      {!state.bookingId && step === 2 && (
        <AuthStep onContinue={(email) => { update({ guestEmail: email }); next() }} />
      )}
      {!state.bookingId && step === 3 && (
        <PaymentStep
          state={state}
          onComplete={(bookingId, checkoutId) => update({ bookingId, sumupCheckoutId: checkoutId })}
        />
      )}
      {state.bookingId && (
        <ConfirmationStep state={state} />
      )}
    </div>
  )
}

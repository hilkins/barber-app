'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { format, addDays } from 'date-fns'
import { fr } from 'date-fns/locale'

interface Service { id: string; name: string; duration_min: number; price_cents: number }
interface Barber { id: string; bio: string | null; photo_url: string | null; users: { full_name: string | null } | null }
interface Slot { start: string; startISO: string; endISO: string }

export interface SelectionResult {
  barberId: string
  barberName: string
  serviceId: string
  serviceName: string
  serviceDurationMin: number
  servicePriceCents: number
  startAt: string
  slotDisplay: string
}

interface Props {
  salonId: string
  onSelect: (result: SelectionResult) => void
}

export default function SelectionStep({ salonId, onSelect }: Props) {
  const [services, setServices] = useState<Service[]>([])
  const [loadingServices, setLoadingServices] = useState(true)

  const [selectedService, setSelectedService] = useState<Service | null>(null)
  const [serviceCollapsed, setServiceCollapsed] = useState(false)

  const [barbers, setBarbers] = useState<Barber[]>([])
  const [loadingBarbers, setLoadingBarbers] = useState(false)
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null)
  const [barberCollapsed, setBarberCollapsed] = useState(false)

  const [selectedDate, setSelectedDate] = useState(new Date())
  const [slots, setSlots] = useState<Slot[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null)

  const days = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i))

  useEffect(() => {
    fetch(`/api/services?salonId=${salonId}`)
      .then(r => r.json())
      .then(data => { setServices(data); setLoadingServices(false) })
      .catch(() => setLoadingServices(false))
  }, [salonId])

  function selectService(service: Service) {
    setSelectedService(service)
    setServiceCollapsed(true)
    setSelectedBarber(null)
    setBarberCollapsed(false)
    setSlots([])
    setSelectedSlot(null)
    setLoadingBarbers(true)
    fetch(`/api/barbers?salonId=${salonId}&serviceId=${service.id}`)
      .then(r => r.json())
      .then(data => { setBarbers(data); setLoadingBarbers(false) })
      .catch(() => setLoadingBarbers(false))
  }

  function selectBarber(barber: Barber) {
    setSelectedBarber(barber)
    setBarberCollapsed(true)
    setSelectedSlot(null)
    setSelectedDate(new Date())
    loadSlots(barber, new Date())
  }

  function loadSlots(barber: Barber, date: Date) {
    if (!selectedService) return
    setLoadingSlots(true)
    setSlots([])
    setSelectedSlot(null)
    const dateStr = format(date, 'yyyy-MM-dd')
    fetch(`/api/slots?barberId=${barber.id}&date=${dateStr}&duration=${selectedService.duration_min}`)
      .then(r => r.json())
      .then(data => { setSlots(data); setLoadingSlots(false) })
      .catch(() => setLoadingSlots(false))
  }

  function handleDateChange(date: Date) {
    setSelectedDate(date)
    if (selectedBarber) loadSlots(selectedBarber, date)
  }

  function handleConfirm() {
    if (!selectedService || !selectedBarber || !selectedSlot) return
    const display = `${format(selectedDate, 'd MMMM', { locale: fr })} à ${selectedSlot.start}`
    onSelect({
      barberId: selectedBarber.id,
      barberName: selectedBarber.users?.full_name ?? 'Coiffeur',
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      serviceDurationMin: selectedService.duration_min,
      servicePriceCents: selectedService.price_cents,
      startAt: selectedSlot.startISO,
      slotDisplay: display,
    })
  }

  if (loadingServices) {
    return <div className="text-center py-8 text-gray-500">Chargement...</div>
  }

  return (
    <div className="space-y-6">

      {/* 1. Service */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold">Prestation</h2>
          {serviceCollapsed && selectedService && (
            <button
              className="text-sm text-gray-500 underline"
              onClick={() => { setServiceCollapsed(false); setSelectedBarber(null); setBarberCollapsed(false); setSlots([]); setSelectedSlot(null) }}
            >
              Modifier
            </button>
          )}
        </div>

        {serviceCollapsed && selectedService ? (
          <div className="bg-gray-50 rounded-lg border px-4 py-3 flex justify-between items-center">
            <span className="font-medium">{selectedService.name}</span>
            <span className="text-sm text-gray-500">{selectedService.duration_min} min · {(selectedService.price_cents / 100).toFixed(2)} €</span>
          </div>
        ) : (
          <div className="grid gap-2">
            {services.map(s => (
              <Card
                key={s.id}
                className={`p-4 cursor-pointer transition-colors ${selectedService?.id === s.id ? 'border-black bg-gray-50' : 'hover:bg-gray-50'}`}
                onClick={() => selectService(s)}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-sm text-gray-500">{s.duration_min} min</div>
                  </div>
                  <div className="font-semibold">{(s.price_cents / 100).toFixed(2)} €</div>
                </div>
              </Card>
            ))}
            {services.length === 0 && (
              <p className="text-gray-400 text-sm">Aucune prestation disponible.</p>
            )}
          </div>
        )}
      </div>

      {/* 2. Barber (after service selected) */}
      {selectedService && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Coiffeur</h2>
            {barberCollapsed && selectedBarber && (
              <button
                className="text-sm text-gray-500 underline"
                onClick={() => { setBarberCollapsed(false); setSlots([]); setSelectedSlot(null) }}
              >
                Modifier
              </button>
            )}
          </div>

          {barberCollapsed && selectedBarber ? (
            <div className="bg-gray-50 rounded-lg border px-4 py-3 flex items-center gap-3">
              {selectedBarber.photo_url && (
                <img src={selectedBarber.photo_url} alt="" className="w-8 h-8 rounded-full object-cover" />
              )}
              <span className="font-medium">{selectedBarber.users?.full_name ?? 'Coiffeur'}</span>
            </div>
          ) : loadingBarbers ? (
            <div className="text-gray-400 text-sm">Chargement...</div>
          ) : barbers.length === 0 ? (
            <p className="text-gray-400 text-sm">Aucun coiffeur disponible pour cette prestation.</p>
          ) : (
            <div className="grid gap-2">
              {barbers.map(b => (
                <Card
                  key={b.id}
                  className={`p-4 cursor-pointer transition-colors ${selectedBarber?.id === b.id ? 'border-black bg-gray-50' : 'hover:bg-gray-50'}`}
                  onClick={() => selectBarber(b)}
                >
                  <div className="flex items-center gap-3">
                    {b.photo_url && (
                      <img src={b.photo_url} alt="" className="w-10 h-10 rounded-full object-cover" />
                    )}
                    <div>
                      <div className="font-medium">{b.users?.full_name ?? 'Coiffeur'}</div>
                      {b.bio && <div className="text-sm text-gray-500">{b.bio}</div>}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. Date + Slot (after barber collapsed = selected) */}
      {barberCollapsed && selectedBarber && selectedService && (
        <div>
          <h2 className="text-lg font-semibold mb-3">Créneau</h2>
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
            {days.map(d => (
              <button
                key={d.toISOString()}
                onClick={() => handleDateChange(d)}
                className={`flex-shrink-0 px-3 py-2 rounded-lg text-sm font-medium border ${
                  format(d, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd')
                    ? 'bg-black text-white border-black'
                    : 'bg-white border-gray-200 hover:border-gray-400'
                }`}
              >
                <div>{format(d, 'EEE', { locale: fr })}</div>
                <div>{format(d, 'd MMM', { locale: fr })}</div>
              </button>
            ))}
          </div>
          {loadingSlots && <div className="text-center py-4 text-gray-400">Chargement...</div>}
          {!loadingSlots && slots.length === 0 && (
            <div className="text-center py-4 text-gray-400">Aucun créneau disponible ce jour.</div>
          )}
          <div className="grid grid-cols-3 gap-2">
            {slots.map(s => (
              <Button
                key={s.startISO}
                variant={selectedSlot?.startISO === s.startISO ? 'default' : 'outline'}
                onClick={() => setSelectedSlot(s)}
              >
                {s.start}
              </Button>
            ))}
          </div>

          {selectedSlot && (
            <div className="mt-4 pt-4 border-t">
              <div className="text-sm text-gray-600 mb-3">
                <strong>{selectedService.name}</strong> avec <strong>{selectedBarber.users?.full_name ?? 'Coiffeur'}</strong>
                {' · '}{format(selectedDate, 'd MMMM', { locale: fr })} à {selectedSlot.start}
              </div>
              <Button onClick={handleConfirm} className="w-full">
                Continuer
              </Button>
            </div>
          )}
        </div>
      )}

    </div>
  )
}

'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import StampCard from '@/components/StampCard'
import { updateProfile } from '@/actions/profile'
import { cancelBooking, rescheduleBooking, getAvailableSlots } from '@/actions/booking'

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  confirmed:  { label: 'Confirmé',  className: 'bg-green-100 text-green-700' },
  completed:  { label: 'Terminé',   className: 'bg-gray-100 text-gray-600' },
  cancelled:  { label: 'Annulé',    className: 'bg-red-100 text-red-700' },
  no_show:    { label: 'No-show',   className: 'bg-orange-100 text-orange-700' },
  pending:    { label: 'En attente',className: 'bg-yellow-100 text-yellow-700' },
}

type Tab = 'reservations' | 'fidelite' | 'compte'

interface Props {
  user: any
  bookings: any[]
  loyaltyCard: any | null
  rewards: any[]
  defaultTab: string
}

type RescheduleState = { bookingId: string; barberId: string; serviceId: string; date: string; slots: { start: string; startISO: string }[]; loadingSlots: boolean }

export default function AccountTabs({ user, bookings, loyaltyCard, rewards, defaultTab }: Props) {
  const validTabs: Tab[] = ['reservations', 'fidelite', 'compte']
  const [tab, setTab] = useState<Tab>(
    validTabs.includes(defaultTab as Tab) ? (defaultTab as Tab) : 'reservations'
  )
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Account form state
  const [phone, setPhone] = useState(user.phone ?? '')
  const [smsOptIn, setSmsOptIn] = useState(user.sms_opt_in ?? false)

  // Booking actions state
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [reschedule, setReschedule] = useState<RescheduleState | null>(null)

  function changeTab(t: Tab) {
    setTab(t)
    router.replace(`/account?tab=${t}`, { scroll: false })
  }

  function saveProfile() {
    startTransition(async () => {
      const res = await updateProfile({ phone, smsOptIn })
      if (res.success) toast.success('Profil mis à jour')
      else toast.error('Erreur lors de la sauvegarde')
    })
  }

  function confirmCancel(bookingId: string) {
    startTransition(async () => {
      const res = await cancelBooking(bookingId)
      if ('error' in res) toast.error(res.error)
      else { toast.success('Rendez-vous annulé'); setCancellingId(null); router.refresh() }
    })
  }

  async function loadSlots(state: RescheduleState, date: string) {
    setReschedule({ ...state, date, loadingSlots: true, slots: [] })
    const res = await getAvailableSlots(state.barberId, state.serviceId, date, state.bookingId)
    setReschedule(s => s ? { ...s, date, loadingSlots: false, slots: res.slots } : null)
  }

  function confirmReschedule(newStartAt: string) {
    if (!reschedule) return
    startTransition(async () => {
      const res = await rescheduleBooking(reschedule.bookingId, newStartAt)
      if ('error' in res) toast.error(res.error)
      else { toast.success('Rendez-vous déplacé'); setReschedule(null); router.refresh() }
    })
  }

  const isUpcoming = (b: any) =>
    ['confirmed', 'pending'].includes(b.status) && new Date(b.start_at) > new Date()

  const mainReward = rewards[0] ?? null

  return (
    <div>
      {/* Tabs */}
      <div className="flex gap-1 border-b mb-6">
        {([
          { id: 'reservations', label: 'Réservations' },
          { id: 'fidelite',     label: 'Fidélité' },
          { id: 'compte',       label: 'Mon compte' },
        ] as { id: Tab; label: string }[]).map(({ id, label }) => (
          <button
            key={id}
            onClick={() => changeTab(id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === id
                ? 'border-black text-black'
                : 'border-transparent text-gray-500 hover:text-black'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Réservations */}
      {tab === 'reservations' && (
        <div className="space-y-3">
          {bookings.length === 0 ? (
            <p className="text-gray-500 text-center py-8">Aucune réservation pour le moment.</p>
          ) : (
            bookings.map((b: any) => {
              const s = STATUS_LABELS[b.status] ?? { label: b.status, className: 'bg-gray-100 text-gray-600' }
              const upcoming = isUpcoming(b)
              const isCancelling = cancellingId === b.id
              const isRescheduling = reschedule?.bookingId === b.id

              return (
                <div key={b.id} className="bg-white rounded-lg border p-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-medium">{b.services?.name}</div>
                      <div className="text-sm text-gray-500">{b.barbers?.users?.full_name}</div>
                      <div className="text-sm text-gray-400 mt-1">
                        {format(parseISO(b.start_at), 'd MMMM yyyy à HH:mm', { locale: fr })}
                      </div>
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ${s.className}`}>
                      {s.label}
                    </span>
                  </div>

                  {/* Actions pour RDV à venir */}
                  {upcoming && !isCancelling && !isRescheduling && (
                    <div className="flex gap-2 mt-3 pt-3 border-t">
                      <Button
                        size="sm" variant="outline"
                        onClick={() => {
                          const todayStr = new Date().toISOString().slice(0, 10)
                          const state: RescheduleState = {
                            bookingId: b.id,
                            barberId: b.barbers?.id ?? b.barber_id,
                            serviceId: b.services?.id ?? b.service_id,
                            date: todayStr,
                            slots: [],
                            loadingSlots: false,
                          }
                          setReschedule(state)
                        }}
                      >
                        Déplacer
                      </Button>
                      <Button
                        size="sm" variant="outline"
                        className="text-red-600 hover:text-red-700 border-red-200 hover:border-red-300"
                        onClick={() => setCancellingId(b.id)}
                      >
                        Annuler
                      </Button>
                    </div>
                  )}

                  {/* Confirmation annulation */}
                  {isCancelling && (
                    <div className="mt-3 pt-3 border-t space-y-2">
                      <p className="text-sm text-gray-600">Confirmer l'annulation de ce rendez-vous ?</p>
                      <div className="flex gap-2">
                        <Button size="sm" variant="destructive" disabled={isPending} onClick={() => confirmCancel(b.id)}>
                          {isPending ? 'Annulation...' : 'Confirmer'}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setCancellingId(null)}>
                          Retour
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Sélection nouveau créneau */}
                  {isRescheduling && reschedule && (
                    <div className="mt-3 pt-3 border-t space-y-3">
                      <div className="flex items-center gap-3">
                        <label className="text-sm font-medium">Nouvelle date :</label>
                        <Input
                          type="date"
                          className="w-40"
                          value={reschedule.date}
                          min={new Date().toISOString().slice(0, 10)}
                          onChange={e => loadSlots(reschedule, e.target.value)}
                        />
                      </div>
                      {reschedule.loadingSlots && <p className="text-sm text-gray-400">Chargement des créneaux...</p>}
                      {!reschedule.loadingSlots && reschedule.slots.length === 0 && reschedule.date && (
                        <p className="text-sm text-gray-400">Aucun créneau disponible ce jour.</p>
                      )}
                      {reschedule.slots.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {reschedule.slots.map(slot => (
                            <Button
                              key={slot.startISO}
                              size="sm" variant="outline"
                              disabled={isPending}
                              onClick={() => confirmReschedule(slot.startISO)}
                            >
                              {slot.start}
                            </Button>
                          ))}
                        </div>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setReschedule(null)}>
                        Annuler
                      </Button>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Fidélité */}
      {tab === 'fidelite' && (
        <div>
          {mainReward ? (
            <StampCard
              stampsEarned={loyaltyCard?.stamp_count ?? 0}
              stampsRequired={mainReward.stamps_required}
              rewardDescription={mainReward.reward_description}
            />
          ) : (
            <p className="text-gray-500 text-center py-8">Aucune récompense configurée pour le moment.</p>
          )}
          {rewards.length > 1 && (
            <div className="mt-6 space-y-2">
              <h2 className="font-semibold text-sm text-gray-600 mb-2">Toutes les récompenses</h2>
              {rewards.map((r: any) => (
                <div key={r.id} className="bg-white rounded-lg border p-3 flex justify-between text-sm">
                  <span>{r.reward_description}</span>
                  <span className="text-gray-400">{r.stamps_required} tampons</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 text-sm text-gray-500">
            Total de visites : <strong>{loyaltyCard?.total_visits ?? 0}</strong>
          </div>
        </div>
      )}

      {/* Mon compte */}
      {tab === 'compte' && (
        <div className="max-w-sm space-y-5">
          <div>
            <Label className="text-gray-500 text-xs">Nom</Label>
            <p className="font-medium mt-0.5">{user.full_name ?? '—'}</p>
          </div>
          <div>
            <Label className="text-gray-500 text-xs">Email</Label>
            <p className="font-medium mt-0.5">{user.email}</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="phone">Téléphone</Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="+33 6 12 34 56 78"
            />
          </div>
          <div className="flex items-center gap-3">
            <input
              id="sms"
              type="checkbox"
              checked={smsOptIn}
              onChange={e => setSmsOptIn(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            <Label htmlFor="sms" className="cursor-pointer">
              Recevoir des rappels par SMS la veille du rendez-vous
            </Label>
          </div>
          <Button onClick={saveProfile} disabled={isPending}>
            {isPending ? 'Enregistrement...' : 'Enregistrer'}
          </Button>
        </div>
      )}
    </div>
  )
}

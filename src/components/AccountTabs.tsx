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
              return (
                <div key={b.id} className="bg-white rounded-lg border p-4 flex justify-between items-start">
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

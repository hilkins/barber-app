'use client'

import { useTransition, useState } from 'react'
import { toast } from 'sonner'
import { upsertSalonSettings } from '@/actions/admin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Salon = {
  id: string
  name: string | null
  address: string | null
  phone: string | null
  cancellation_window_hours: number | null
}

type Props = {
  salon: Salon
}

export default function SettingsSection({ salon }: Props) {
  const [isPending, startTransition] = useTransition()
  const [name, setName] = useState(salon.name ?? '')
  const [address, setAddress] = useState(salon.address ?? '')
  const [phone, setPhone] = useState(salon.phone ?? '')
  const [cancellationWindowHours, setCancellationWindowHours] = useState(
    String(salon.cancellation_window_hours ?? 24)
  )

  function handleSave() {
    const hours = parseInt(cancellationWindowHours, 10)
    if (isNaN(hours) || hours < 0) {
      toast.error('Le délai d\'annulation doit être un nombre positif.')
      return
    }

    startTransition(async () => {
      const result = await upsertSalonSettings({
        id: salon.id,
        name: name.trim() || undefined,
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        cancellationWindowHours: hours,
      })
      if (result.success) {
        toast.success('Paramètres enregistrés.')
      } else {
        toast.error('Erreur lors de la sauvegarde.')
      }
    })
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Paramètres du salon</h1>
      <div className="bg-white rounded-lg border p-6 space-y-4">
        <div className="space-y-1">
          <Label htmlFor="name">Nom du salon</Label>
          <Input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mon salon"
            disabled={isPending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="address">Adresse</Label>
          <Input
            id="address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="1 rue Exemple, Paris"
            disabled={isPending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="phone">Téléphone</Label>
          <Input
            id="phone"
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+33 1 23 45 67 89"
            disabled={isPending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cancellationWindowHours">Délai annulation gratuite (heures)</Label>
          <Input
            id="cancellationWindowHours"
            type="number"
            min={0}
            value={cancellationWindowHours}
            onChange={(e) => setCancellationWindowHours(e.target.value)}
            placeholder="24"
            disabled={isPending}
          />
        </div>
        <div className="pt-2">
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </div>
    </div>
  )
}

'use client'

import { useTransition, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { upsertBarber, deleteBarber } from '@/actions/admin'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

type Props = {
  barber: {
    id: string
    bio: string | null
    is_active: boolean
    user_id: string
    salon_id: string
    users: {
      full_name: string | null
      email: string
    } | null
  }
}

export default function BarberEditForm({ barber }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [bio, setBio] = useState(barber.bio ?? '')
  const [isActive, setIsActive] = useState(barber.is_active)

  function handleSave() {
    startTransition(async () => {
      const result = await upsertBarber({
        id: barber.id,
        userId: barber.user_id,
        salonId: barber.salon_id,
        bio: bio.trim() || undefined,
        isActive,
      })
      if (result.success) {
        toast.success('Coiffeur mis à jour.')
      } else {
        toast.error('Erreur lors de la mise à jour.')
      }
    })
  }

  function handleDelete() {
    if (!confirm('Supprimer ce coiffeur ? Cette action est irréversible.')) return
    startTransition(async () => {
      const result = await deleteBarber(barber.id)
      if (result.success) {
        toast.success('Coiffeur supprimé.')
        router.push('/admin/barbers')
      } else {
        toast.error('Erreur lors de la suppression.')
      }
    })
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <div className="font-semibold text-lg">{barber.users?.full_name ?? '—'}</div>
        <div className="text-sm text-gray-500">{barber.users?.email}</div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="bio">Bio</Label>
        <textarea
          id="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          disabled={isPending}
          rows={4}
          placeholder="Présentation du coiffeur…"
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <div className="flex items-center gap-2">
        <input
          id="isActive"
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          disabled={isPending}
          className="h-4 w-4 rounded border-gray-300"
        />
        <Label htmlFor="isActive">Actif</Label>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <Button onClick={handleSave} disabled={isPending}>
          {isPending ? 'En cours…' : 'Enregistrer'}
        </Button>
        <Button
          variant="destructive"
          onClick={handleDelete}
          disabled={isPending}
        >
          Supprimer le coiffeur
        </Button>
      </div>
    </div>
  )
}

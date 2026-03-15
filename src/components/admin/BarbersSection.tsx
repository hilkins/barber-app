'use client'

import { useTransition, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { upsertBarber } from '@/actions/admin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Barber = {
  id: string
  bio: string | null
  is_active: boolean
  users: {
    full_name: string | null
    email: string
  } | null
}

type NonBarberUser = {
  id: string
  email: string
  full_name: string | null
}

type Props = {
  salonId: string
  barbers: Barber[]
  nonBarberUsers: NonBarberUser[]
}

type AddFormState = {
  userId: string
  bio: string
}

const defaultAddForm: AddFormState = {
  userId: '',
  bio: '',
}

export default function BarbersSection({ salonId, barbers, nonBarberUsers }: Props) {
  const [isPending, startTransition] = useTransition()
  const [showAddForm, setShowAddForm] = useState(false)
  const [addForm, setAddForm] = useState<AddFormState>(defaultAddForm)

  function handleAddFormChange(field: keyof AddFormState, value: string) {
    setAddForm((prev) => ({ ...prev, [field]: value }))
  }

  function submitAdd() {
    if (!addForm.userId) {
      toast.error('Veuillez sélectionner un utilisateur.')
      return
    }

    startTransition(async () => {
      const result = await upsertBarber({
        userId: addForm.userId,
        salonId,
        bio: addForm.bio.trim() || undefined,
        isActive: true,
      })
      if (result.success) {
        toast.success('Coiffeur ajouté.')
        setShowAddForm(false)
        setAddForm(defaultAddForm)
      } else {
        toast.error('Erreur lors de l\'ajout.')
      }
    })
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Coiffeurs</h1>
        <Button
          onClick={() => setShowAddForm(true)}
          disabled={showAddForm || isPending}
        >
          Ajouter un coiffeur
        </Button>
      </div>

      {showAddForm && (
        <div className="bg-white rounded-lg border p-4 mb-4">
          <h2 className="font-semibold mb-4">Nouveau coiffeur</h2>
          <div className="space-y-4 max-w-md">
            <div className="space-y-1">
              <Label htmlFor="userId">Utilisateur</Label>
              {nonBarberUsers.length === 0 ? (
                <p className="text-sm text-gray-500">Aucun utilisateur disponible.</p>
              ) : (
                <select
                  id="userId"
                  value={addForm.userId}
                  onChange={(e) => handleAddFormChange('userId', e.target.value)}
                  disabled={isPending}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">— Sélectionner un utilisateur —</option>
                  {nonBarberUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name ? `${u.full_name} (${u.email})` : u.email}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="bio">Bio</Label>
              <textarea
                id="bio"
                value={addForm.bio}
                onChange={(e) => handleAddFormChange('bio', e.target.value)}
                disabled={isPending}
                rows={3}
                placeholder="Présentation du coiffeur…"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <div className="flex gap-2">
              <Button onClick={submitAdd} disabled={isPending || nonBarberUsers.length === 0}>
                {isPending ? 'En cours…' : 'Ajouter'}
              </Button>
              <Button
                variant="outline"
                onClick={() => { setShowAddForm(false); setAddForm(defaultAddForm) }}
                disabled={isPending}
              >
                Annuler
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {barbers.length === 0 && (
          <p className="text-gray-500 text-sm">Aucun coiffeur pour l'instant.</p>
        )}
        {barbers.map((b) => (
          <div key={b.id} className="bg-white rounded-lg border p-4 flex justify-between items-center">
            <div>
              <div className="font-medium">{b.users?.full_name ?? '—'}</div>
              <div className="text-sm text-gray-500">{b.users?.email}</div>
              {b.bio && <div className="text-sm text-gray-400 mt-1">{b.bio}</div>}
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-xs px-2 py-1 rounded-full ${b.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                {b.is_active ? 'Actif' : 'Inactif'}
              </span>
              <Link href={`/admin/barbers/${b.id}`}>
                <Button variant="outline" size="sm">Modifier</Button>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

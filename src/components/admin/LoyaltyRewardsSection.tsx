'use client'

import { useTransition, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { upsertLoyaltyReward, deleteLoyaltyReward } from '@/actions/admin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Reward = {
  id: string
  stamps_required: number
  reward_description: string
  is_active: boolean
}

type Props = {
  salonId: string
  rewards: Reward[]
}

type FormState = {
  description: string
  stampsRequired: string
  isActive: boolean
}

const defaultForm: FormState = {
  description: '',
  stampsRequired: '',
  isActive: true,
}

function rewardToForm(r: Reward): FormState {
  return {
    description: r.reward_description,
    stampsRequired: String(r.stamps_required),
    isActive: r.is_active,
  }
}

export default function LoyaltyRewardsSection({ salonId, rewards }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [addForm, setAddForm] = useState<FormState>(defaultForm)
  const [editForms, setEditForms] = useState<Record<string, FormState>>({})

  function startEdit(reward: Reward) {
    setEditingId(reward.id)
    setEditForms((prev) => ({ ...prev, [reward.id]: rewardToForm(reward) }))
  }

  function cancelEdit() {
    setEditingId(null)
  }

  function handleAddFormChange(field: keyof FormState, value: string | boolean) {
    setAddForm((prev) => ({ ...prev, [field]: value }))
  }

  function handleEditFormChange(id: string, field: keyof FormState, value: string | boolean) {
    setEditForms((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }))
  }

  function submitAdd() {
    const description = addForm.description.trim()
    const stampsRequired = parseInt(addForm.stampsRequired, 10)

    if (!description || isNaN(stampsRequired) || stampsRequired < 1) {
      toast.error('Veuillez remplir tous les champs correctement.')
      return
    }

    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        salonId,
        rewardDescription: description,
        stampsRequired,
        isActive: addForm.isActive,
      })
      if (result.success) {
        toast.success('Récompense ajoutée.')
        setShowAddForm(false)
        setAddForm(defaultForm)
        router.refresh()
      } else {
        toast.error("Erreur lors de l'ajout.")
      }
    })
  }

  function submitEdit(id: string) {
    const form = editForms[id]
    const description = form.description.trim()
    const stampsRequired = parseInt(form.stampsRequired, 10)

    if (!description || isNaN(stampsRequired) || stampsRequired < 1) {
      toast.error('Veuillez remplir tous les champs correctement.')
      return
    }

    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        id,
        salonId,
        rewardDescription: description,
        stampsRequired,
        isActive: form.isActive,
      })
      if (result.success) {
        toast.success('Récompense mise à jour.')
        setEditingId(null)
        router.refresh()
      } else {
        toast.error('Erreur lors de la mise à jour.')
      }
    })
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteLoyaltyReward(id)
      if (result.success) {
        toast.success('Récompense supprimée.')
        router.refresh()
      } else {
        toast.error('Erreur lors de la suppression.')
      }
    })
  }

  function handleToggleActive(reward: Reward) {
    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        id: reward.id,
        salonId,
        rewardDescription: reward.reward_description,
        stampsRequired: reward.stamps_required,
        isActive: !reward.is_active,
      })
      if (result.success) {
        toast.success(reward.is_active ? 'Récompense désactivée.' : 'Récompense activée.')
        router.refresh()
      } else {
        toast.error('Erreur lors du changement de statut.')
      }
    })
  }

  return (
    <div className="max-w-2xl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Récompenses fidélité</h1>
        <Button
          onClick={() => { setShowAddForm(true); setEditingId(null) }}
          disabled={showAddForm || isPending}
        >
          Ajouter une récompense
        </Button>
      </div>

      {showAddForm && (
        <div className="bg-white rounded-lg border p-4 mb-4">
          <h2 className="font-semibold mb-4">Nouvelle récompense</h2>
          <RewardForm
            form={addForm}
            onChange={handleAddFormChange}
            onSubmit={submitAdd}
            onCancel={() => { setShowAddForm(false); setAddForm(defaultForm) }}
            isPending={isPending}
            submitLabel="Ajouter"
          />
        </div>
      )}

      <div className="space-y-3">
        {rewards.map((reward) =>
          editingId === reward.id ? (
            <div key={reward.id} className="bg-white rounded-lg border p-4">
              <h2 className="font-semibold mb-4">Modifier la récompense</h2>
              <RewardForm
                form={editForms[reward.id] ?? rewardToForm(reward)}
                onChange={(field, value) => handleEditFormChange(reward.id, field, value)}
                onSubmit={() => submitEdit(reward.id)}
                onCancel={cancelEdit}
                isPending={isPending}
                submitLabel="Enregistrer"
              />
            </div>
          ) : (
            <div key={reward.id} className="bg-white rounded-lg border p-4 flex justify-between items-center">
              <div>
                <div className="font-medium">{reward.reward_description}</div>
                <div className="text-sm text-gray-500">{reward.stamps_required} tampons requis</div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs px-2 py-1 rounded-full ${reward.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}
                >
                  {reward.is_active ? 'Actif' : 'Inactif'}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => startEdit(reward)}
                  disabled={isPending}
                >
                  Modifier
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleToggleActive(reward)}
                  disabled={isPending}
                >
                  {reward.is_active ? 'Désactiver' : 'Activer'}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDelete(reward.id)}
                  disabled={isPending}
                >
                  Supprimer
                </Button>
              </div>
            </div>
          )
        )}
        {rewards.length === 0 && !showAddForm && (
          <div className="text-center py-8 text-gray-400">Aucune récompense configurée</div>
        )}
      </div>
    </div>
  )
}

type RewardFormProps = {
  form: FormState
  onChange: (field: keyof FormState, value: string | boolean) => void
  onSubmit: () => void
  onCancel: () => void
  isPending: boolean
  submitLabel: string
}

function RewardForm({ form, onChange, onSubmit, onCancel, isPending, submitLabel }: RewardFormProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="description">Description</Label>
          <Input
            id="description"
            type="text"
            value={form.description}
            onChange={(e) => onChange('description', e.target.value)}
            placeholder="Ex: Coupe gratuite"
            disabled={isPending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="stampsRequired">Tampons requis</Label>
          <Input
            id="stampsRequired"
            type="number"
            min={1}
            value={form.stampsRequired}
            onChange={(e) => onChange('stampsRequired', e.target.value)}
            placeholder="10"
            disabled={isPending}
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <input
          id="isActive"
          type="checkbox"
          checked={form.isActive}
          onChange={(e) => onChange('isActive', e.target.checked)}
          disabled={isPending}
          className="h-4 w-4 rounded border-gray-300"
        />
        <Label htmlFor="isActive">Actif</Label>
      </div>
      <div className="flex gap-2">
        <Button onClick={onSubmit} disabled={isPending}>
          {isPending ? 'En cours…' : submitLabel}
        </Button>
        <Button variant="outline" onClick={onCancel} disabled={isPending}>
          Annuler
        </Button>
      </div>
    </div>
  )
}

'use client'

import { useTransition, useState } from 'react'
import { toast } from 'sonner'
import { upsertService, deleteService } from '@/actions/admin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Service = {
  id: string
  name: string
  duration_min: number
  price_cents: number
  is_active: boolean
}

type Props = {
  salonId: string
  services: Service[]
}

type FormState = {
  name: string
  durationMin: string
  priceEuros: string
  isActive: boolean
}

const defaultForm: FormState = {
  name: '',
  durationMin: '',
  priceEuros: '',
  isActive: true,
}

function serviceToForm(s: Service): FormState {
  return {
    name: s.name,
    durationMin: String(s.duration_min),
    priceEuros: (s.price_cents / 100).toFixed(2),
    isActive: s.is_active,
  }
}

export default function ServicesSection({ salonId, services }: Props) {
  const [isPending, startTransition] = useTransition()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [addForm, setAddForm] = useState<FormState>(defaultForm)
  const [editForms, setEditForms] = useState<Record<string, FormState>>({})

  function startEdit(service: Service) {
    setEditingId(service.id)
    setEditForms((prev) => ({ ...prev, [service.id]: serviceToForm(service) }))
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
    const name = addForm.name.trim()
    const durationMin = parseInt(addForm.durationMin, 10)
    const priceEuros = parseFloat(addForm.priceEuros)

    if (!name || isNaN(durationMin) || isNaN(priceEuros)) {
      toast.error('Veuillez remplir tous les champs correctement.')
      return
    }

    startTransition(async () => {
      const result = await upsertService({
        salonId,
        name,
        durationMin,
        priceCents: Math.round(priceEuros * 100),
        isActive: addForm.isActive,
      })
      if (result.success) {
        toast.success('Prestation ajoutée.')
        setShowAddForm(false)
        setAddForm(defaultForm)
      } else {
        toast.error('Erreur lors de l\'ajout.')
      }
    })
  }

  function submitEdit(id: string) {
    const form = editForms[id]
    const name = form.name.trim()
    const durationMin = parseInt(form.durationMin, 10)
    const priceEuros = parseFloat(form.priceEuros)

    if (!name || isNaN(durationMin) || isNaN(priceEuros)) {
      toast.error('Veuillez remplir tous les champs correctement.')
      return
    }

    startTransition(async () => {
      const result = await upsertService({
        id,
        salonId,
        name,
        durationMin,
        priceCents: Math.round(priceEuros * 100),
        isActive: form.isActive,
      })
      if (result.success) {
        toast.success('Prestation mise à jour.')
        setEditingId(null)
      } else {
        toast.error('Erreur lors de la mise à jour.')
      }
    })
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteService(id)
      if (result.success) {
        toast.success('Prestation supprimée.')
      } else {
        toast.error('Erreur lors de la suppression.')
      }
    })
  }

  function handleToggleActive(service: Service) {
    startTransition(async () => {
      const result = await upsertService({
        id: service.id,
        salonId,
        name: service.name,
        durationMin: service.duration_min,
        priceCents: service.price_cents,
        isActive: !service.is_active,
      })
      if (result.success) {
        toast.success(service.is_active ? 'Prestation désactivée.' : 'Prestation activée.')
      } else {
        toast.error('Erreur lors du changement de statut.')
      }
    })
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Prestations</h1>
        <Button
          onClick={() => { setShowAddForm(true); setEditingId(null) }}
          disabled={showAddForm || isPending}
        >
          Ajouter une prestation
        </Button>
      </div>

      {showAddForm && (
        <div className="bg-white rounded-lg border p-4 mb-4">
          <h2 className="font-semibold mb-4">Nouvelle prestation</h2>
          <ServiceForm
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
        {services.map((service) =>
          editingId === service.id ? (
            <div key={service.id} className="bg-white rounded-lg border p-4">
              <h2 className="font-semibold mb-4">Modifier la prestation</h2>
              <ServiceForm
                form={editForms[service.id] ?? serviceToForm(service)}
                onChange={(field, value) => handleEditFormChange(service.id, field, value)}
                onSubmit={() => submitEdit(service.id)}
                onCancel={cancelEdit}
                isPending={isPending}
                submitLabel="Enregistrer"
              />
            </div>
          ) : (
            <div key={service.id} className="bg-white rounded-lg border p-4 flex justify-between items-center">
              <div>
                <div className="font-medium">{service.name}</div>
                <div className="text-sm text-gray-500">
                  {service.duration_min} min · {(service.price_cents / 100).toFixed(2)} €
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs px-2 py-1 rounded-full ${service.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}
                >
                  {service.is_active ? 'Actif' : 'Inactif'}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => startEdit(service)}
                  disabled={isPending}
                >
                  Modifier
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleToggleActive(service)}
                  disabled={isPending}
                >
                  {service.is_active ? 'Désactiver' : 'Activer'}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDelete(service.id)}
                  disabled={isPending}
                >
                  Supprimer
                </Button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  )
}

type ServiceFormProps = {
  form: FormState
  onChange: (field: keyof FormState, value: string | boolean) => void
  onSubmit: () => void
  onCancel: () => void
  isPending: boolean
  submitLabel: string
}

function ServiceForm({ form, onChange, onSubmit, onCancel, isPending, submitLabel }: ServiceFormProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="name">Nom</Label>
          <Input
            id="name"
            type="text"
            value={form.name}
            onChange={(e) => onChange('name', e.target.value)}
            placeholder="Ex: Coupe homme"
            disabled={isPending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="duration">Durée (minutes)</Label>
          <Input
            id="duration"
            type="number"
            min={1}
            value={form.durationMin}
            onChange={(e) => onChange('durationMin', e.target.value)}
            placeholder="30"
            disabled={isPending}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="price">Prix (€)</Label>
          <Input
            id="price"
            type="number"
            min={0}
            step={0.01}
            value={form.priceEuros}
            onChange={(e) => onChange('priceEuros', e.target.value)}
            placeholder="25.00"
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

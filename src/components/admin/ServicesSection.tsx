"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import { upsertService, deleteService } from "@/actions/admin";

const CATEGORIES = ["Cheveux", "Formules", "Barbe", "Soins du visage", "Locks"];

type Service = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  duration_min: number;
  price_cents: number;
  is_active: boolean;
};

type Props = {
  salonId: string;
  services: Service[];
};

type FormState = {
  name: string;
  category: string;
  description: string;
  durationMin: string;
  priceEuros: string;
  isActive: boolean;
};

const defaultForm: FormState = {
  name: "",
  category: "",
  description: "",
  durationMin: "",
  priceEuros: "",
  isActive: true,
};

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: "2px",
  outline: "none",
} as const;

const cardStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
} as const;

function serviceToForm(s: Service): FormState {
  return {
    name: s.name,
    category: s.category ?? "",
    description: s.description ?? "",
    durationMin: String(s.duration_min),
    priceEuros: s.price_cents === 0 ? "0" : (s.price_cents / 100).toFixed(2),
    isActive: s.is_active,
  };
}

export default function ServicesSection({ salonId, services }: Props) {
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<FormState>(defaultForm);
  const [editForms, setEditForms] = useState<Record<string, FormState>>({});

  function startEdit(service: Service) {
    setEditingId(service.id);
    setEditForms((prev) => ({ ...prev, [service.id]: serviceToForm(service) }));
  }

  function cancelEdit() {
    setEditingId(null);
  }

  function handleAddFormChange(
    field: keyof FormState,
    value: string | boolean,
  ) {
    setAddForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleEditFormChange(
    id: string,
    field: keyof FormState,
    value: string | boolean,
  ) {
    setEditForms((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  }

  function submitAdd() {
    const name = addForm.name.trim();
    const durationMin = parseInt(addForm.durationMin, 10);
    const priceEuros = parseFloat(addForm.priceEuros);

    if (!name || isNaN(durationMin) || isNaN(priceEuros)) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }

    startTransition(async () => {
      const result = await upsertService({
        salonId,
        name,
        category: addForm.category || undefined,
        description: addForm.description.trim() || undefined,
        durationMin,
        priceCents: Math.round(priceEuros * 100),
        isActive: addForm.isActive,
      });
      if (result.success) {
        toast.success("Prestation ajoutée.");
        setShowAddForm(false);
        setAddForm(defaultForm);
      } else {
        toast.error("Erreur lors de l'ajout.");
      }
    });
  }

  function submitEdit(id: string) {
    const form = editForms[id];
    const name = form.name.trim();
    const durationMin = parseInt(form.durationMin, 10);
    const priceEuros = parseFloat(form.priceEuros);

    if (!name || isNaN(durationMin) || isNaN(priceEuros)) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }

    startTransition(async () => {
      const result = await upsertService({
        id,
        salonId,
        name,
        category: form.category || undefined,
        description: form.description.trim() || undefined,
        durationMin,
        priceCents: Math.round(priceEuros * 100),
        isActive: form.isActive,
      });
      if (result.success) {
        toast.success("Prestation mise à jour.");
        setEditingId(null);
      } else {
        toast.error("Erreur lors de la mise à jour.");
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteService(id);
      if (result.success) {
        toast.success("Prestation supprimée.");
      } else {
        toast.error("Erreur lors de la suppression.");
      }
    });
  }

  function handleToggleActive(service: Service) {
    startTransition(async () => {
      const result = await upsertService({
        id: service.id,
        salonId,
        name: service.name,
        category: service.category ?? undefined,
        description: service.description ?? undefined,
        durationMin: service.duration_min,
        priceCents: service.price_cents,
        isActive: !service.is_active,
      });
      if (result.success) {
        toast.success(
          service.is_active ? "Prestation désactivée." : "Prestation activée.",
        );
      } else {
        toast.error("Erreur lors du changement de statut.");
      }
    });
  }

  // Group by category, uncategorised last
  const grouped: Record<string, Service[]> = {};
  for (const s of services) {
    const cat = s.category ?? "Autres";
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(s);
  }
  const orderedCategories = [
    ...CATEGORIES.filter((c) => grouped[c]),
    ...Object.keys(grouped).filter((c) => !CATEGORIES.includes(c)),
  ];

  return (
    <div>
      <div className="flex justify-between items-start mb-2">
        <h1
          className="font-serif font-light text-3xl"
          style={{ color: "var(--charcoal)" }}
        >
          Prestations
        </h1>
        {!showAddForm && !editingId && (
          <button
            onClick={() => {
              setShowAddForm(true);
              setEditingId(null);
            }}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: "var(--charcoal)", color: "#fff" }}
          >
            Ajouter une prestation
          </button>
        )}
      </div>
      <div className="gold-rule mb-8" />

      {showAddForm && (
        <div className="p-5 mb-6" style={cardStyle}>
          <h2
            className="font-serif font-light text-xl mb-4"
            style={{ color: "var(--charcoal)" }}
          >
            Nouvelle prestation
          </h2>
          <ServiceForm
            form={addForm}
            onChange={handleAddFormChange}
            onSubmit={submitAdd}
            onCancel={() => {
              setShowAddForm(false);
              setAddForm(defaultForm);
            }}
            isPending={isPending}
            submitLabel="Ajouter"
            inputStyle={inputStyle}
          />
        </div>
      )}

      <div className="space-y-8">
        {orderedCategories.map((cat) => (
          <div key={cat}>
            <h2
              className="font-sans text-xs tracking-widest uppercase mb-3"
              style={{ color: "var(--muted-foreground)" }}
            >
              {cat}
            </h2>
            <div className="space-y-2">
              {grouped[cat].map((service) =>
                editingId === service.id ? (
                  <div key={service.id} className="p-5" style={cardStyle}>
                    <h2
                      className="font-serif font-light text-xl mb-4"
                      style={{ color: "var(--charcoal)" }}
                    >
                      Modifier la prestation
                    </h2>
                    <ServiceForm
                      form={editForms[service.id] ?? serviceToForm(service)}
                      onChange={(field, value) =>
                        handleEditFormChange(service.id, field, value)
                      }
                      onSubmit={() => submitEdit(service.id)}
                      onCancel={cancelEdit}
                      isPending={isPending}
                      submitLabel="Enregistrer"
                      inputStyle={inputStyle}
                    />
                  </div>
                ) : (
                  <div
                    key={service.id}
                    className="p-4 flex justify-between items-center"
                    style={cardStyle}
                  >
                    <div>
                      <div
                        className="font-sans font-medium text-sm"
                        style={{ color: "var(--foreground)" }}
                      >
                        {service.name}
                      </div>
                      <div
                        className="font-sans text-xs mt-0.5"
                        style={{ color: "var(--muted-foreground)" }}
                      >
                        {service.duration_min} min ·{" "}
                        {service.price_cents === 0
                          ? "Sur devis"
                          : `${(service.price_cents / 100).toFixed(2)} €`}
                      </div>
                      {service.description && (
                        <div
                          className="font-sans text-xs mt-1 italic"
                          style={{ color: "var(--muted-foreground)" }}
                        >
                          {service.description}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className="font-sans text-xs px-2 py-1"
                        style={
                          service.is_active
                            ? {
                                background: "oklch(0.715 0.098 78 / 0.12)",
                                color: "oklch(0.58 0.098 78)",
                                borderRadius: "2px",
                              }
                            : {
                                background: "var(--muted)",
                                color: "var(--muted-foreground)",
                                borderRadius: "2px",
                              }
                        }
                      >
                        {service.is_active ? "Actif" : "Inactif"}
                      </span>
                      <button
                        onClick={() => startEdit(service)}
                        disabled={isPending}
                        className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                        style={{
                          border: "1px solid var(--border)",
                          color: "var(--foreground)",
                        }}
                      >
                        Modifier
                      </button>
                      <button
                        onClick={() => handleToggleActive(service)}
                        disabled={isPending}
                        className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                        style={{
                          border: "1px solid var(--border)",
                          color: "var(--foreground)",
                        }}
                      >
                        {service.is_active ? "Désactiver" : "Activer"}
                      </button>
                      <button
                        onClick={() => handleDelete(service.id)}
                        disabled={isPending}
                        className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                        style={{
                          border: "1px solid var(--destructive)",
                          color: "var(--destructive)",
                        }}
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type ServiceFormProps = {
  form: FormState;
  onChange: (field: keyof FormState, value: string | boolean) => void;
  onSubmit: () => void;
  onCancel: () => void;
  isPending: boolean;
  submitLabel: string;
  inputStyle: React.CSSProperties;
};

function ServiceForm({
  form,
  onChange,
  onSubmit,
  onCancel,
  isPending,
  submitLabel,
  inputStyle,
}: ServiceFormProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="svc-name"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Nom
          </label>
          <input
            id="svc-name"
            type="text"
            value={form.name}
            onChange={(e) => onChange("name", e.target.value)}
            placeholder="Ex: Coupe Adulte"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
        <div>
          <label
            htmlFor="svc-category"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Catégorie
          </label>
          <select
            id="svc-category"
            value={form.category}
            onChange={(e) => onChange("category", e.target.value)}
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          >
            <option value="">Sans catégorie</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label
          htmlFor="svc-description"
          className="block font-sans text-xs tracking-widest uppercase mb-1"
          style={{ color: "var(--muted-foreground)" }}
        >
          Description (optionnel)
        </label>
        <textarea
          id="svc-description"
          value={form.description}
          onChange={(e) => onChange("description", e.target.value)}
          placeholder="Ex: Jusqu'à 11 ans inclus"
          disabled={isPending}
          rows={2}
          className="w-full font-sans text-sm px-3 py-2 resize-none"
          style={inputStyle}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="svc-duration"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Durée (min)
          </label>
          <input
            id="svc-duration"
            type="number"
            min={1}
            value={form.durationMin}
            onChange={(e) => onChange("durationMin", e.target.value)}
            placeholder="30"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
        <div>
          <label
            htmlFor="svc-price"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Prix (€) — 0 pour devis
          </label>
          <input
            id="svc-price"
            type="number"
            min={0}
            step={0.01}
            value={form.priceEuros}
            onChange={(e) => onChange("priceEuros", e.target.value)}
            placeholder="20.00"
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={form.isActive}
          onChange={(e) => onChange("isActive", e.target.checked)}
          disabled={isPending}
          className="h-4 w-4"
        />
        <span
          className="font-sans text-xs tracking-widest uppercase"
          style={{ color: "var(--muted-foreground)" }}
        >
          Actif
        </span>
      </label>
      <div className="flex gap-2">
        <button
          onClick={onSubmit}
          disabled={isPending}
          className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{ background: "var(--charcoal)", color: "#fff" }}
        >
          {isPending ? "En cours…" : submitLabel}
        </button>
        <button
          onClick={onCancel}
          disabled={isPending}
          className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
          style={{
            border: "1px solid var(--border)",
            color: "var(--foreground)",
            borderRadius: "2px",
          }}
        >
          Annuler
        </button>
      </div>
    </div>
  );
}

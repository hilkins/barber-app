"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, X, Trash2 } from "lucide-react";
import {
  upsertService,
  deleteService,
  setServiceBarbers,
} from "@/actions/admin";
import Modal from "./Modal";

// Default display order — categories not in this list appear after, alphabetically
const CATEGORY_ORDER = [
  "Cheveux",
  "Formules",
  "Barbe",
  "Soins du visage",
  "Locks",
];

type Service = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  duration_min: number;
  price_cents: number;
  is_active: boolean;
};

type Barber = {
  id: string;
  is_active: boolean;
  users: { full_name: string | null } | null;
};

type Props = {
  salonId: string;
  services: Service[];
  barbers: Barber[];
  assignedBarbersByService: Record<string, string[]>;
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

export default function ServicesSection({
  salonId,
  services,
  barbers,
  assignedBarbersByService,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [selectedBarberIds, setSelectedBarberIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  // Derive known categories from services for the form datalist
  const knownCategories = [
    ...new Set([
      ...CATEGORY_ORDER,
      ...services.map((s) => s.category).filter(Boolean),
    ]),
  ] as string[];

  function openAdd() {
    setForm(defaultForm);
    setSelectedBarberIds([]);
    setShowAddModal(true);
  }

  function openEdit(service: Service) {
    setForm(serviceToForm(service));
    setSelectedBarberIds(assignedBarbersByService[service.id] ?? []);
    setEditingService(service);
  }

  function handleFormChange(field: keyof FormState, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function toggleBarber(barberId: string) {
    setSelectedBarberIds((prev) =>
      prev.includes(barberId)
        ? prev.filter((id) => id !== barberId)
        : [...prev, barberId],
    );
  }

  function submitAdd() {
    const name = form.name.trim();
    const durationMin = parseInt(form.durationMin, 10);
    const priceEuros = parseFloat(form.priceEuros);
    if (!name || isNaN(durationMin) || isNaN(priceEuros)) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }
    startTransition(async () => {
      const result = await upsertService({
        salonId,
        name,
        category: form.category || undefined,
        description: form.description.trim() || undefined,
        durationMin,
        priceCents: Math.round(priceEuros * 100),
        isActive: form.isActive,
      });
      if (result.success) {
        if (selectedBarberIds.length > 0 && result.id) {
          await setServiceBarbers(result.id, selectedBarberIds);
        }
        toast.success("Prestation ajoutée.");
        setShowAddModal(false);
        setForm(defaultForm);
        setSelectedBarberIds([]);
      } else {
        toast.error("Erreur lors de l'ajout.");
      }
    });
  }

  function submitEdit() {
    if (!editingService) return;
    const name = form.name.trim();
    const durationMin = parseInt(form.durationMin, 10);
    const priceEuros = parseFloat(form.priceEuros);
    if (!name || isNaN(durationMin) || isNaN(priceEuros)) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }
    startTransition(async () => {
      const [result] = await Promise.all([
        upsertService({
          id: editingService.id,
          salonId,
          name,
          category: form.category || undefined,
          description: form.description.trim() || undefined,
          durationMin,
          priceCents: Math.round(priceEuros * 100),
          isActive: form.isActive,
        }),
        setServiceBarbers(editingService.id, selectedBarberIds),
      ]);
      if (result.success) {
        toast.success("Prestation mise à jour.");
        setEditingService(null);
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
        setConfirmDeleteId(null);
        setEditingService(null);
      } else {
        toast.error("Erreur lors de la suppression.");
        setConfirmDeleteId(null);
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
    ...CATEGORY_ORDER.filter((c) => grouped[c]),
    ...Object.keys(grouped)
      .filter((c) => !CATEGORY_ORDER.includes(c))
      .sort(),
  ];

  const [openCategory, setOpenCategory] = useState<string | null>(
    orderedCategories[0] ?? null,
  );

  function toggleCategory(cat: string) {
    setOpenCategory((prev) => (prev === cat ? null : cat));
  }

  return (
    <>
      <div>
        <div className="flex justify-between items-start mb-2">
          <h1
            className="font-serif font-light text-3xl"
            style={{ color: "var(--foreground)" }}
          >
            Prestations
          </h1>
          <button
            onClick={openAdd}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              background: "var(--primary)",
              color: "var(--primary-foreground)",
            }}
          >
            Ajouter une prestation
          </button>
        </div>
        <div className="gold-rule mb-8" />

        <div className="space-y-8">
          {orderedCategories.map((cat) => (
            <div key={cat}>
              <button
                onClick={() => toggleCategory(cat)}
                className="flex items-center gap-2 w-full text-left mb-3 group"
              >
                <span
                  className="font-sans text-xs tracking-widest uppercase"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  {cat}
                </span>
                <span
                  className="font-sans text-xs"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  ({grouped[cat].length})
                </span>
                <ChevronDown
                  size={14}
                  className="transition-transform"
                  style={{
                    color: "var(--muted-foreground)",
                    transform:
                      openCategory !== cat ? "rotate(-90deg)" : "rotate(0deg)",
                  }}
                />
              </button>
              {openCategory === cat && (
                <div className="space-y-2">
                  {grouped[cat].map((service) => (
                    <div
                      key={service.id}
                      className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                      style={cardStyle}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="flex-shrink-0 font-sans text-xs px-2 py-0.5"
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
                          <div
                            className="font-sans font-medium text-sm truncate"
                            style={{ color: "var(--foreground)" }}
                          >
                            {service.name}
                          </div>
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
                            className="font-sans text-xs mt-1 italic line-clamp-2"
                            style={{ color: "var(--muted-foreground)" }}
                          >
                            {service.description}
                          </div>
                        )}
                        {service.is_active &&
                          !assignedBarbersByService[service.id]?.length && (
                            <div
                              className="font-sans text-xs mt-1"
                              style={{ color: "var(--destructive)" }}
                            >
                              Aucun coiffeur associé
                            </div>
                          )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {confirmDeleteId === service.id ? (
                          <>
                            <button
                              onClick={() => handleDelete(service.id)}
                              disabled={isPending}
                              className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                              style={{
                                border: "1px solid var(--destructive)",
                                color: "var(--destructive)",
                              }}
                            >
                              Confirmer
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isPending}
                              className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                              style={{
                                border: "1px solid var(--border)",
                                color: "var(--muted-foreground)",
                              }}
                            >
                              Annuler
                            </button>
                          </>
                        ) : (
                          <>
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
                              onClick={() => openEdit(service)}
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
                              onClick={() => setConfirmDeleteId(service.id)}
                              disabled={isPending}
                              className="p-1.5 rounded-sm transition-opacity hover:opacity-70 disabled:opacity-50"
                              style={{ color: "var(--muted-foreground)" }}
                              aria-label="Supprimer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add modal */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Nouvelle prestation"
      >
        <ServiceForm
          form={form}
          onChange={handleFormChange}
          onSubmit={submitAdd}
          onCancel={() => setShowAddModal(false)}
          isPending={isPending}
          submitLabel="Ajouter"
          inputStyle={inputStyle}
          categories={knownCategories}
          barbers={barbers}
          selectedBarberIds={selectedBarberIds}
          onToggleBarber={toggleBarber}
        />
      </Modal>

      {/* Edit modal */}
      <Modal
        open={editingService !== null}
        onClose={() => setEditingService(null)}
        title="Modifier la prestation"
      >
        <ServiceForm
          form={form}
          onChange={handleFormChange}
          onSubmit={submitEdit}
          onCancel={() => setEditingService(null)}
          isPending={isPending}
          submitLabel="Enregistrer"
          inputStyle={inputStyle}
          categories={knownCategories}
          barbers={barbers}
          selectedBarberIds={selectedBarberIds}
          onToggleBarber={toggleBarber}
        />
      </Modal>
    </>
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
  categories: string[];
  barbers: Barber[];
  selectedBarberIds: string[];
  onToggleBarber: (barberId: string) => void;
};

function ServiceForm({
  form,
  onChange,
  onSubmit,
  onCancel,
  isPending,
  submitLabel,
  inputStyle,
  categories,
  barbers,
  selectedBarberIds,
  onToggleBarber,
}: ServiceFormProps) {
  const [creatingNew, setCreatingNew] = useState(
    form.category !== "" && !categories.includes(form.category),
  );

  const selectValue = creatingNew ? "__new__" : form.category;

  function handleSelectChange(val: string) {
    if (val === "__new__") {
      setCreatingNew(true);
      onChange("category", "");
    } else {
      setCreatingNew(false);
      onChange("category", val);
    }
  }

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
          {creatingNew ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={form.category}
                onChange={(e) => onChange("category", e.target.value)}
                placeholder="Nom de la nouvelle catégorie"
                disabled={isPending}
                autoFocus
                className="flex-1 font-sans text-sm px-3 py-2"
                style={inputStyle}
              />
              <button
                type="button"
                onClick={() => {
                  setCreatingNew(false);
                  onChange("category", "");
                }}
                disabled={isPending}
                className="p-2 transition-opacity hover:opacity-70"
                style={{ color: "var(--muted-foreground)" }}
                aria-label="Annuler"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <select
              id="svc-category"
              value={selectValue}
              onChange={(e) => handleSelectChange(e.target.value)}
              disabled={isPending}
              className="w-full font-sans text-sm px-3 py-2"
              style={inputStyle}
            >
              <option value="">Sans catégorie</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__new__">+ Nouvelle catégorie…</option>
            </select>
          )}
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
      {barbers.length > 0 && (
        <div>
          <p
            className="font-sans text-xs tracking-widest uppercase mb-2"
            style={{ color: "var(--muted-foreground)" }}
          >
            Coiffeurs proposant cette prestation
          </p>
          <div className="flex flex-wrap gap-2">
            {barbers.map((b) => {
              const checked = selectedBarberIds.includes(b.id);
              return (
                <label
                  key={b.id}
                  className="flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-sm font-sans text-xs transition-opacity hover:opacity-80"
                  style={{
                    border: `1px solid ${checked ? "var(--gold)" : "var(--border)"}`,
                    color: checked ? "var(--gold)" : "var(--muted-foreground)",
                    opacity: isPending ? 0.5 : 1,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleBarber(b.id)}
                    disabled={isPending}
                    className="sr-only"
                  />
                  {b.users?.full_name ?? "—"}
                </label>
              );
            })}
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <button
          onClick={onSubmit}
          disabled={isPending}
          className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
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

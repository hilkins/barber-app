"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, Eye, EyeOff, GripVertical, Pencil } from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  upsertService,
  deleteService,
  setServiceBarbers,
  reorderCategories,
  reorderServices,
} from "@/actions/admin";
import Modal, { AdminCard, CardIconButton, DeleteIconButton } from "./Modal";

type Category = { id: string; name: string; sort_order: number };

type Service = {
  id: string;
  name: string;
  category_id: string | null;
  description: string | null;
  duration_min: number;
  price_cents: number;
  is_active: boolean;
  color: string | null;
};

type Barber = {
  id: string;
  is_active: boolean;
  users: { full_name: string | null } | null;
};

type Props = {
  salonId: string;
  services: Service[];
  categories: Category[];
  barbers: Barber[];
  assignedBarbersByService: Record<string, string[]>;
};

type FormState = {
  name: string;
  categoryId: string;
  description: string;
  durationMin: string;
  priceEuros: string;
  isActive: boolean;
  color: string;
};

const defaultForm: FormState = {
  name: "",
  categoryId: "",
  description: "",
  durationMin: "",
  priceEuros: "",
  isActive: true,
  color: "",
};

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: "2px",
  outline: "none",
} as const;

function serviceToForm(s: Service): FormState {
  return {
    name: s.name,
    categoryId: s.category_id ?? "",
    description: s.description ?? "",
    durationMin: String(s.duration_min),
    priceEuros: s.price_cents === 0 ? "0" : (s.price_cents / 100).toFixed(2),
    isActive: s.is_active,
    color: s.color ?? "",
  };
}

export default function ServicesSection({
  salonId,
  services,
  categories,
  barbers,
  assignedBarbersByService,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<FormState>(defaultForm);
  const [selectedBarberIds, setSelectedBarberIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
        categoryId: form.categoryId || undefined,
        description: form.description.trim() || undefined,
        durationMin,
        priceCents: Math.round(priceEuros * 100),
        isActive: form.isActive,
        color: form.color || null,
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
          categoryId: form.categoryId || undefined,
          description: form.description.trim() || undefined,
          durationMin,
          priceCents: Math.round(priceEuros * 100),
          isActive: form.isActive,
          color: form.color || null,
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
        categoryId: service.category_id ?? undefined,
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

  const sensors = useSensors(useSensor(PointerSensor));

  // Group services by category
  const grouped: Record<string, Service[]> = {};
  for (const s of services) {
    const catId = s.category_id ?? "__uncategorised__";
    if (!grouped[catId]) grouped[catId] = [];
    grouped[catId].push(s);
  }

  const initialCategoryIds = [
    ...categories.map((c) => c.id).filter((id) => grouped[id]),
    ...(grouped["__uncategorised__"] ? ["__uncategorised__"] : []),
  ];

  const [categoryOrder, setCategoryOrder] =
    useState<string[]>(initialCategoryIds);

  const [serviceOrder, setServiceOrder] = useState<Record<string, string[]>>(
    () => {
      const init: Record<string, string[]> = {};
      for (const catId of initialCategoryIds) {
        init[catId] = (grouped[catId] ?? []).map((s) => s.id);
      }
      return init;
    },
  );

  const [openCategory, setOpenCategory] = useState<string | null>(
    initialCategoryIds[0] ?? null,
  );

  function toggleCategory(cat: string) {
    setOpenCategory((prev) => (prev === cat ? null : cat));
  }

  function handleCategoryDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = categoryOrder.indexOf(String(active.id));
    const newIndex = categoryOrder.indexOf(String(over.id));
    const next = arrayMove(categoryOrder, oldIndex, newIndex);
    setCategoryOrder(next);
    startTransition(async () => {
      const realIds = next.filter((id) => id !== "__uncategorised__");
      await reorderCategories(realIds);
    });
  }

  function handleServiceDragEnd(catId: string, event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const current = serviceOrder[catId] ?? [];
    const oldIndex = current.indexOf(String(active.id));
    const newIndex = current.indexOf(String(over.id));
    const next = arrayMove(current, oldIndex, newIndex);
    setServiceOrder((prev) => ({ ...prev, [catId]: next }));
    startTransition(async () => {
      await reorderServices(next);
    });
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

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleCategoryDragEnd}
        >
          <SortableContext
            items={categoryOrder}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-8">
              {categoryOrder.map((catId) => {
                const catName =
                  catId === "__uncategorised__"
                    ? "Autres"
                    : (categories.find((c) => c.id === catId)?.name ?? catId);
                const catServices = (serviceOrder[catId] ?? [])
                  .map((id) => services.find((s) => s.id === id))
                  .filter(Boolean) as Service[];
                return (
                  <SortableCategoryItem
                    key={catId}
                    id={catId}
                    header={
                      <button
                        onClick={() => toggleCategory(catId)}
                        className="flex items-center gap-2 flex-1 text-left"
                      >
                        <span
                          className="font-sans text-xs tracking-widest uppercase"
                          style={{ color: "var(--muted-foreground)" }}
                        >
                          {catName}
                        </span>
                        <span
                          className="font-sans text-xs"
                          style={{ color: "var(--muted-foreground)" }}
                        >
                          ({catServices.length})
                        </span>
                        <ChevronDown
                          size={14}
                          className="transition-transform"
                          style={{
                            color: "var(--muted-foreground)",
                            transform:
                              openCategory !== catId
                                ? "rotate(-90deg)"
                                : "rotate(0deg)",
                          }}
                        />
                      </button>
                    }
                  >
                    {openCategory === catId && (
                      <DndContext
                        sensors={sensors}
                        collisionDetection={closestCenter}
                        onDragEnd={(e) => handleServiceDragEnd(catId, e)}
                      >
                        <SortableContext
                          items={serviceOrder[catId] ?? []}
                          strategy={verticalListSortingStrategy}
                        >
                          <div className="space-y-2 mt-3">
                            {catServices.map((service) => (
                              <SortableServiceItem
                                key={service.id}
                                id={service.id}
                              >
                                <AdminCard
                                  isActive={service.is_active}
                                  name={service.name}
                                  colorDot={service.color ?? undefined}
                                  actions={
                                    <>
                                      <CardIconButton
                                        onClick={() =>
                                          handleToggleActive(service)
                                        }
                                        disabled={isPending}
                                        title={
                                          service.is_active
                                            ? "Désactiver"
                                            : "Activer"
                                        }
                                      >
                                        {service.is_active ? (
                                          <EyeOff size={14} />
                                        ) : (
                                          <Eye size={14} />
                                        )}
                                      </CardIconButton>
                                      <CardIconButton
                                        onClick={() => openEdit(service)}
                                        disabled={isPending}
                                        title="Modifier"
                                      >
                                        <Pencil size={14} />
                                      </CardIconButton>
                                      <DeleteIconButton
                                        onClick={() =>
                                          setConfirmDeleteId(service.id)
                                        }
                                        disabled={isPending}
                                      />
                                    </>
                                  }
                                >
                                  <div
                                    className="font-sans text-xs mt-0.5"
                                    style={{ color: "var(--muted-foreground)" }}
                                  >
                                    {service.duration_min} min ·{" "}
                                    {service.price_cents === 0
                                      ? "Sur devis"
                                      : `${(service.price_cents / 100).toFixed(2)} €`}
                                  </div>
                                  {service.is_active &&
                                    !assignedBarbersByService[service.id]
                                      ?.length && (
                                      <div
                                        className="font-sans text-xs mt-0.5"
                                        style={{ color: "var(--destructive)" }}
                                      >
                                        Aucun coiffeur associé
                                      </div>
                                    )}
                                </AdminCard>
                              </SortableServiceItem>
                            ))}
                          </div>
                        </SortableContext>
                      </DndContext>
                    )}
                  </SortableCategoryItem>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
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
          categories={categories}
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
          categories={categories}
          barbers={barbers}
          selectedBarberIds={selectedBarberIds}
          onToggleBarber={toggleBarber}
        />
      </Modal>

      {/* Delete confirmation modal */}
      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title="Supprimer la prestation"
        width="sm"
      >
        <p
          className="font-sans text-sm mb-6"
          style={{ color: "var(--muted-foreground)" }}
        >
          Cette action est irréversible.
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => handleDelete(confirmDeleteId!)}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              background: "var(--destructive)",
              color: "var(--destructive-foreground)",
            }}
          >
            {isPending ? "En cours…" : "Supprimer"}
          </button>
          <button
            onClick={() => setConfirmDeleteId(null)}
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
      </Modal>
    </>
  );
}

function SortableCategoryItem({
  id,
  header,
  children,
}: {
  id: string;
  header: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className="flex items-center gap-2 mb-3">
        <button
          {...attributes}
          {...listeners}
          className="flex-shrink-0 cursor-grab active:cursor-grabbing touch-none"
          style={{ color: "var(--muted-foreground)", lineHeight: 0 }}
          aria-label="Réordonner"
          tabIndex={-1}
        >
          <GripVertical size={14} />
        </button>
        {header}
      </div>
      {children}
    </div>
  );
}

function SortableServiceItem({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="flex items-stretch gap-1"
    >
      <button
        {...attributes}
        {...listeners}
        className="flex-shrink-0 flex items-center cursor-grab active:cursor-grabbing touch-none px-1"
        style={{ color: "var(--muted-foreground)" }}
        aria-label="Réordonner"
        tabIndex={-1}
      >
        <GripVertical size={14} />
      </button>
      <div className="flex-1 min-w-0">{children}</div>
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
  categories: Category[];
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
            value={form.categoryId}
            onChange={(e) => onChange("categoryId", e.target.value)}
            disabled={isPending}
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          >
            <option value="">Sans catégorie</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="svc-duration"
            className="block font-sans text-xs tracking-widests uppercase mb-1"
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
        <div>
          <label
            htmlFor="svc-color"
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Couleur planning
          </label>
          <div className="flex items-center gap-2">
            <input
              id="svc-color"
              type="color"
              value={form.color || "#888888"}
              onChange={(e) => onChange("color", e.target.value)}
              disabled={isPending}
              className="h-9 w-12 rounded-sm cursor-pointer disabled:opacity-50"
              style={{
                border: "1px solid var(--border)",
                background: "none",
                padding: "2px",
              }}
            />
            {form.color && (
              <button
                type="button"
                onClick={() => onChange("color", "")}
                disabled={isPending}
                className="font-sans text-xs transition-opacity hover:opacity-70"
                style={{ color: "var(--muted-foreground)" }}
              >
                Effacer
              </button>
            )}
          </div>
        </div>
      </div>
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

# Modal Configuration UI — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all inline add/edit forms in the Configuration tab with modals, keeping lists always visible and moving Delete into edit modals.

**Architecture:** A single shared `Modal` component wraps existing form sub-components (`ServiceForm`, `RewardForm`, `BarberAvailabilitiesPanel`, etc.) without changing their internals. Each section manages a single modal-descriptor state instead of multiple expanded-ID states.

**Tech Stack:** Next.js 15 App Router, React 19, Tailwind CSS, existing design tokens (`var(--card)`, `var(--charcoal)`, etc.)

---

## File Map

| File | Action | Purpose |
|---|---|---|
| `src/components/admin/Modal.tsx` | **Create** | Shared modal wrapper |
| `src/components/admin/ServicesSection.tsx` | **Modify** | Swap inline forms for modals |
| `src/components/admin/LoyaltyRewardsSection.tsx` | **Modify** | Swap inline forms for modals |
| `src/components/admin/BarbersSection.tsx` | **Modify** | Collapse 3 state vars → 1, wrap panels in modals |

---

## Task 1: Create shared Modal component

**Files:**
- Create: `src/components/admin/Modal.tsx`

- [ ] **Step 1: Create the Modal component**

```tsx
// src/components/admin/Modal.tsx
"use client";

import { useEffect, type ReactNode } from "react";

type ModalWidth = "sm" | "md" | "lg";

const WIDTH_MAP: Record<ModalWidth, number> = {
  sm: 384,
  md: 512,
  lg: 640,
};

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: ModalWidth;
};

export default function Modal({
  open,
  onClose,
  title,
  children,
  width = "md",
}: Props) {
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        background: "rgba(0,0,0,0.5)",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: "2px",
          width: "100%",
          maxWidth: WIDTH_MAP[width],
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "1.25rem 1.5rem",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <h2
            className="font-serif font-light text-xl"
            style={{ color: "var(--charcoal)" }}
          >
            {title}
          </h2>
          <button
            onClick={onClose}
            className="font-sans text-sm transition-opacity hover:opacity-60"
            style={{ color: "var(--muted-foreground)" }}
          >
            ✕
          </button>
        </div>
        <div style={{ padding: "1.5rem" }}>{children}</div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd /home/hwbb/projects/barber-reservation/.worktrees/feature/barber-app
npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors mentioning `Modal.tsx`

- [ ] **Step 3: Commit**

```bash
git add src/components/admin/Modal.tsx
git commit -m "feat: add shared Modal component for config UI"
```

---

## Task 2: Refactor ServicesSection

**Files:**
- Modify: `src/components/admin/ServicesSection.tsx`

The `ServiceForm` sub-component at the bottom of the file is unchanged. Only the top-level `ServicesSection` component changes: state simplifies, forms move into modals, Delete moves from row into edit modal footer.

- [ ] **Step 1: Replace the ServicesSection component (leave ServiceForm unchanged)**

Replace everything from `export default function ServicesSection` through the closing `}` before `type ServiceFormProps` with the following. Leave `ServiceFormProps`, `ServiceForm`, and all code below it untouched.

```tsx
export default function ServicesSection({ salonId, services }: Props) {
  const [isPending, startTransition] = useTransition();
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<FormState>(defaultForm);

  function openAdd() {
    setForm(defaultForm);
    setShowAddModal(true);
  }

  function openEdit(service: Service) {
    setForm(serviceToForm(service));
    setEditingService(service);
  }

  function handleFormChange(field: keyof FormState, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }));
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
        toast.success("Prestation ajoutée.");
        setShowAddModal(false);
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
      const result = await upsertService({
        id: editingService.id,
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
        setEditingService(null);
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
    <>
      <div>
        <div className="flex justify-between items-start mb-2">
          <h1
            className="font-serif font-light text-3xl"
            style={{ color: "var(--charcoal)" }}
          >
            Prestations
          </h1>
          <button
            onClick={openAdd}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: "var(--charcoal)", color: "#fff" }}
          >
            Ajouter une prestation
          </button>
        </div>
        <div className="gold-rule mb-8" />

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
                {grouped[cat].map((service) => (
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
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add modal */}
      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Nouvelle prestation">
        <ServiceForm
          form={form}
          onChange={handleFormChange}
          onSubmit={submitAdd}
          onCancel={() => setShowAddModal(false)}
          isPending={isPending}
          submitLabel="Ajouter"
          inputStyle={inputStyle}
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
        />
        <div
          style={{
            marginTop: "1.5rem",
            paddingTop: "1rem",
            borderTop: "1px solid var(--border)",
          }}
        >
          <button
            onClick={() => editingService && handleDelete(editingService.id)}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-4 py-2 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{
              border: "1px solid var(--destructive)",
              color: "var(--destructive)",
            }}
          >
            Supprimer la prestation
          </button>
        </div>
      </Modal>
    </>
  );
}
```

- [ ] **Step 2: Add Modal import at the top of the file**

Add to the existing imports:
```tsx
import Modal from "./Modal";
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/ServicesSection.tsx
git commit -m "refactor: services section uses modal for add/edit"
```

---

## Task 3: Refactor LoyaltyRewardsSection

**Files:**
- Modify: `src/components/admin/LoyaltyRewardsSection.tsx`

Same pattern as Task 2. `RewardForm` sub-component is unchanged.

- [ ] **Step 1: Replace the LoyaltyRewardsSection component (leave RewardForm unchanged)**

Replace everything from `export default function LoyaltyRewardsSection` through the closing `}` before `type RewardFormProps` with the following:

```tsx
export default function LoyaltyRewardsSection({ salonId, rewards }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingReward, setEditingReward] = useState<Reward | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<FormState>(defaultForm);

  function openAdd() {
    setForm(defaultForm);
    setShowAddModal(true);
  }

  function openEdit(reward: Reward) {
    setForm(rewardToForm(reward));
    setEditingReward(reward);
  }

  function handleFormChange(field: keyof FormState, value: string | boolean) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function submitAdd() {
    const description = form.description.trim();
    const stampsRequired = parseInt(form.stampsRequired, 10);
    if (!description || isNaN(stampsRequired) || stampsRequired < 1) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }
    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        salonId,
        rewardDescription: description,
        stampsRequired,
        isActive: form.isActive,
      });
      if (result.success) {
        toast.success("Récompense ajoutée.");
        setShowAddModal(false);
        router.refresh();
      } else {
        toast.error("Erreur lors de l'ajout.");
      }
    });
  }

  function submitEdit() {
    if (!editingReward) return;
    const description = form.description.trim();
    const stampsRequired = parseInt(form.stampsRequired, 10);
    if (!description || isNaN(stampsRequired) || stampsRequired < 1) {
      toast.error("Veuillez remplir tous les champs correctement.");
      return;
    }
    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        id: editingReward.id,
        salonId,
        rewardDescription: description,
        stampsRequired,
        isActive: form.isActive,
      });
      if (result.success) {
        toast.success("Récompense mise à jour.");
        setEditingReward(null);
        router.refresh();
      } else {
        toast.error("Erreur lors de la mise à jour.");
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteLoyaltyReward(id);
      if (result.success) {
        toast.success("Récompense supprimée.");
        setEditingReward(null);
        router.refresh();
      } else {
        toast.error("Erreur lors de la suppression.");
      }
    });
  }

  function handleToggleActive(reward: Reward) {
    startTransition(async () => {
      const result = await upsertLoyaltyReward({
        id: reward.id,
        salonId,
        rewardDescription: reward.reward_description,
        stampsRequired: reward.stamps_required,
        isActive: !reward.is_active,
      });
      if (result.success) {
        toast.success(
          reward.is_active ? "Récompense désactivée." : "Récompense activée.",
        );
        router.refresh();
      } else {
        toast.error("Erreur lors du changement de statut.");
      }
    });
  }

  return (
    <>
      <div>
        <div className="flex justify-between items-start mb-2">
          <h1
            className="font-serif font-light text-3xl"
            style={{ color: "var(--charcoal)" }}
          >
            Récompenses fidélité
          </h1>
          <button
            onClick={openAdd}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: "var(--charcoal)", color: "#fff" }}
          >
            Ajouter
          </button>
        </div>
        <div className="gold-rule mb-8" />

        <div className="space-y-3">
          {rewards.length === 0 && (
            <p
              className="font-sans text-sm py-8 text-center"
              style={{ color: "var(--muted-foreground)" }}
            >
              Aucune récompense configurée
            </p>
          )}
          {rewards.map((reward) => (
            <div
              key={reward.id}
              className="p-4 flex justify-between items-center"
              style={cardStyle}
            >
              <div>
                <div
                  className="font-sans font-medium text-sm"
                  style={{ color: "var(--foreground)" }}
                >
                  {reward.reward_description}
                </div>
                <div
                  className="font-sans text-xs mt-0.5"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  {reward.stamps_required} tampons requis
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="font-sans text-xs px-2 py-1"
                  style={
                    reward.is_active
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
                  {reward.is_active ? "Actif" : "Inactif"}
                </span>
                <button
                  onClick={() => handleToggleActive(reward)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--border)",
                    color: "var(--foreground)",
                  }}
                >
                  {reward.is_active ? "Désactiver" : "Activer"}
                </button>
                <button
                  onClick={() => openEdit(reward)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-4 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--border)",
                    color: "var(--foreground)",
                  }}
                >
                  Modifier
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add modal */}
      <Modal open={showAddModal} onClose={() => setShowAddModal(false)} title="Nouvelle récompense" width="sm">
        <RewardForm
          form={form}
          onChange={handleFormChange}
          onSubmit={submitAdd}
          onCancel={() => setShowAddModal(false)}
          isPending={isPending}
          submitLabel="Ajouter"
          inputStyle={inputStyle}
        />
      </Modal>

      {/* Edit modal */}
      <Modal
        open={editingReward !== null}
        onClose={() => setEditingReward(null)}
        title="Modifier la récompense"
        width="sm"
      >
        <RewardForm
          form={form}
          onChange={handleFormChange}
          onSubmit={submitEdit}
          onCancel={() => setEditingReward(null)}
          isPending={isPending}
          submitLabel="Enregistrer"
          inputStyle={inputStyle}
        />
        <div
          style={{
            marginTop: "1.5rem",
            paddingTop: "1rem",
            borderTop: "1px solid var(--border)",
          }}
        >
          <button
            onClick={() => editingReward && handleDelete(editingReward.id)}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-4 py-2 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{
              border: "1px solid var(--destructive)",
              color: "var(--destructive)",
            }}
          >
            Supprimer la récompense
          </button>
        </div>
      </Modal>
    </>
  );
}
```

- [ ] **Step 2: Add Modal import**

Add to existing imports:
```tsx
import Modal from "./Modal";
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors

- [ ] **Step 4: Commit**

```bash
git add src/components/admin/LoyaltyRewardsSection.tsx
git commit -m "refactor: loyalty rewards section uses modal for add/edit"
```

---

## Task 4: Refactor BarbersSection

**Files:**
- Modify: `src/components/admin/BarbersSection.tsx`

This is the largest change. The sub-components (`BarberAvailabilitiesPanel`, `VacationsPanel`, `BarberInlineEditPanel`) are unchanged — they just get wrapped in `<Modal>`. The outer `BarbersSection` state collapses from 3 ID vars to 1 modal descriptor.

- [ ] **Step 1: Add Modal import and BarberModal type**

At the top of `BarbersSection.tsx`, add the import:
```tsx
import Modal from "./Modal";
```

Add the type after the existing `Props` type:
```tsx
type BarberModal =
  | { type: "add" }
  | { type: "edit"; barberId: string }
  | { type: "availability"; barberId: string }
  | { type: "vacation"; barberId: string }
  | null;
```

- [ ] **Step 2: Replace BarbersSection state and open/close helpers**

In `export default function BarbersSection`, replace:
```tsx
const [isPending, startTransition] = useTransition();
const [showAddForm, setShowAddForm] = useState(false);
const [addForm, setAddForm] = useState<AddFormState>(defaultAddForm);
const [expandedBarberId, setExpandedBarberId] = useState<string | null>(null);
const [editingBarberId, setEditingBarberId] = useState<string | null>(null);
const [vacationBarberId, setVacationBarberId] = useState<string | null>(null);
```

With:
```tsx
const [isPending, startTransition] = useTransition();
const [addForm, setAddForm] = useState<AddFormState>(defaultAddForm);
const [modal, setModal] = useState<BarberModal>(null);
```

- [ ] **Step 3: Replace the "Ajouter un coiffeur" button and inline add form**

Find the header section that renders the "Ajouter un coiffeur" button and the `{showAddForm && (...)}` block. Replace the entire section (button + inline form) with:

```tsx
<div className="flex justify-between items-start mb-2">
  <h1
    className="font-serif font-light text-3xl"
    style={{ color: "var(--charcoal)" }}
  >
    Coiffeurs
  </h1>
  <button
    onClick={() => { setAddForm(defaultAddForm); setModal({ type: "add" }); }}
    disabled={isPending}
    className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
    style={{ background: "var(--charcoal)", color: "#fff" }}
  >
    Ajouter un coiffeur
  </button>
</div>
<div className="gold-rule mb-8" />
```

- [ ] **Step 4: Replace barber row buttons**

Inside the `{barbers.map((b) => (...))}` section, find the three action buttons and replace them:

```tsx
<div className="flex items-center gap-3">
  <span
    className="font-sans text-xs px-2 py-1"
    style={
      b.is_active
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
    {b.is_active ? "Actif" : "Inactif"}
  </span>
  <button
    onClick={() => setModal({ type: "availability", barberId: b.id })}
    className="font-sans text-xs tracking-widest uppercase px-4 py-2 rounded-sm transition-opacity hover:opacity-80"
    style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
  >
    Disponibilités
  </button>
  <button
    onClick={() => setModal({ type: "vacation", barberId: b.id })}
    className="font-sans text-xs tracking-widest uppercase px-4 py-2 rounded-sm transition-opacity hover:opacity-80"
    style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
  >
    Congés
  </button>
  <button
    onClick={() => setModal({ type: "edit", barberId: b.id })}
    className="font-sans text-xs tracking-widest uppercase px-4 py-2 rounded-sm transition-opacity hover:opacity-80"
    style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
  >
    Modifier
  </button>
</div>
```

- [ ] **Step 5: Remove the three inline panel render blocks**

Delete these three blocks that appear after the header row inside the barber card:
```tsx
{/* Availability panel */}
{expandedBarberId === b.id && (
  <BarberAvailabilitiesPanel ... />
)}

{/* Vacation panel */}
{vacationBarberId === b.id && (
  <VacationsPanel ... />
)}

{/* Inline edit panel */}
{editingBarberId === b.id && (
  <BarberInlineEditPanel ... />
)}
```

- [ ] **Step 6: Add modals after the barbers list, before the closing `</div>` of the return**

Add the following four modals. Place them just before the final `</div>` that closes the return fragment (after the `{barbers.map(...)}` block):

```tsx
{/* Add barber modal */}
<Modal
  open={modal?.type === "add"}
  onClose={() => setModal(null)}
  title="Nouveau coiffeur"
  width="sm"
>
  <div className="space-y-4">
    <div>
      <label
        htmlFor="barberName"
        className="block font-sans text-xs tracking-widest uppercase mb-1"
        style={{ color: "var(--muted-foreground)" }}
      >
        Nom
      </label>
      <input
        id="barberName"
        type="text"
        value={addForm.name}
        onChange={(e) => handleAddFormChange("name", e.target.value)}
        disabled={isPending}
        placeholder="Prénom Nom"
        className="w-full font-sans text-sm px-3 py-2"
        style={inputStyle}
      />
    </div>
    <div>
      <label
        htmlFor="barberEmail"
        className="block font-sans text-xs tracking-widest uppercase mb-1"
        style={{ color: "var(--muted-foreground)" }}
      >
        Email
      </label>
      <input
        id="barberEmail"
        type="email"
        value={addForm.email}
        onChange={(e) => handleAddFormChange("email", e.target.value)}
        disabled={isPending}
        placeholder="coiffeur@example.com"
        className="w-full font-sans text-sm px-3 py-2"
        style={inputStyle}
      />
    </div>
    <div>
      <label
        htmlFor="bio"
        className="block font-sans text-xs tracking-widest uppercase mb-1"
        style={{ color: "var(--muted-foreground)" }}
      >
        Bio
      </label>
      <textarea
        id="bio"
        value={addForm.bio}
        onChange={(e) => handleAddFormChange("bio", e.target.value)}
        disabled={isPending}
        rows={3}
        placeholder="Présentation du coiffeur…"
        className="w-full font-sans text-sm px-3 py-2"
        style={inputStyle}
      />
    </div>
    <div className="flex gap-2">
      <button
        onClick={submitAdd}
        disabled={isPending}
        className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
        style={{ background: "var(--charcoal)", color: "#fff" }}
      >
        {isPending ? "En cours…" : "Inviter"}
      </button>
      <button
        onClick={() => setModal(null)}
        disabled={isPending}
        className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
        style={{ border: "1px solid var(--border)", color: "var(--foreground)", borderRadius: "2px" }}
      >
        Annuler
      </button>
    </div>
  </div>
</Modal>

{/* Availability modal */}
{modal?.type === "availability" && (
  <Modal
    open
    onClose={() => setModal(null)}
    title="Disponibilités hebdomadaires"
  >
    <BarberAvailabilitiesPanel
      barberId={modal.barberId}
      initialAvailabilities={availabilitiesByBarber[modal.barberId] ?? []}
      openingHours={openingHours}
    />
  </Modal>
)}

{/* Vacation modal */}
{modal?.type === "vacation" && (
  <Modal
    open
    onClose={() => setModal(null)}
    title="Congés & indisponibilités"
  >
    <VacationsPanel
      barberId={modal.barberId}
      initialExceptions={exceptionsByBarber[modal.barberId] ?? []}
    />
  </Modal>
)}

{/* Edit barber modal */}
{modal?.type === "edit" && (
  <Modal
    open
    onClose={() => setModal(null)}
    title="Modifier le coiffeur"
  >
    <BarberInlineEditPanel
      barber={barbers.find((b) => b.id === modal.barberId)!}
      allServices={allServices}
      initialAssignedIds={assignedServicesByBarber[modal.barberId] ?? []}
      onClose={() => setModal(null)}
    />
  </Modal>
)}
```

- [ ] **Step 7: Update submitAdd to close modal on success**

Find the `submitAdd` function and update the success branch to close the modal instead of hiding the form:

```tsx
if (result.success) {
  toast.success("Invitation envoyée.");
  setModal(null);
  setAddForm(defaultAddForm);
}
```

- [ ] **Step 8: Verify TypeScript compiles**

```bash
npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors

- [ ] **Step 9: Commit**

```bash
git add src/components/admin/BarbersSection.tsx
git commit -m "refactor: barbers section uses modals for add/edit/availability/vacation"
```

---

## Self-Review Checklist

- [x] Modal component created with ESC + backdrop close
- [x] ServicesSection: add modal, edit modal, delete in edit modal footer, toggle-active stays on row
- [x] LoyaltyRewardsSection: same pattern as Services
- [x] BarbersSection: 4 modals (add, edit, availability, vacation), 3 row buttons preserved
- [x] `BarberAvailabilitiesPanel`, `VacationsPanel`, `BarberInlineEditPanel` internals untouched
- [x] All `onClose` callbacks point to `setModal(null)` consistently
- [x] `openingHours` prop correctly threaded to `BarberAvailabilitiesPanel`
- [x] No TBDs or placeholder steps — all code is complete

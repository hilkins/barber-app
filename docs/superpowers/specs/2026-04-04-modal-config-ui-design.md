# Modal Configuration UI — Design Spec

**Date:** 2026-04-04  
**Scope:** Configuration tab — Coiffeurs, Prestations, Fidélité sections

---

## Problem

All add/edit forms in the configuration tab expand inline, pushing list content down and only allowing one item to be edited at a time. Delete buttons live directly on list rows, making accidental deletion easy.

## Goal

Replace all inline expand forms with modals. The list stays fully visible at all times. Delete moves into the edit modal.

---

## Shared Modal Component

**File:** `src/components/admin/Modal.tsx`

A single reusable modal wrapper used across all configuration sections.

**Props:**
```typescript
type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  width?: 'sm' | 'md' | 'lg'   // sm=384px, md=512px, lg=640px — default md
}
```

**Behaviour:**
- Fixed overlay with semi-transparent dark backdrop (`rgba(0,0,0,0.5)`)
- Centered card, white background, `var(--card)` + `var(--border)` styling to match existing design system
- `✕` button top-right closes modal
- Clicking backdrop closes modal
- Pressing Escape closes modal
- No body scroll lock needed (admin panel is already a controlled layout)
- One modal open at a time — enforced by each section's state shape

---

## BarbersSection

**File:** `src/components/admin/BarbersSection.tsx`

### State change

Replace three separate expanded-ID states:
```typescript
// Before
const [expandedBarberId, setExpandedBarberId] = useState<string | null>(null)
const [editingBarberId, setEditingBarberId] = useState<string | null>(null)
const [vacationBarberId, setVacationBarberId] = useState<string | null>(null)
```

With a single modal descriptor:
```typescript
type BarberModal =
  | { type: 'edit'; barberId: string }
  | { type: 'availability'; barberId: string }
  | { type: 'vacation'; barberId: string }
  | { type: 'add' }
  | null

const [modal, setModal] = useState<BarberModal>(null)
```

### Row buttons (unchanged labels, now open modals)

Each barber row keeps its 3 buttons:
- **Disponibilités** → opens `{ type: 'availability', barberId }`
- **Congés** → opens `{ type: 'vacation', barberId }`
- **Modifier** → opens `{ type: 'edit', barberId }`

"Ajouter un coiffeur" header button → opens `{ type: 'add' }`

### Modals

| Modal | Content | Width | Delete? |
|---|---|---|---|
| Add barber | Invite form (name, email, bio) | sm | — |
| Edit barber | Bio, active toggle, assigned services | md | Yes — bottom-left |
| Availability | `BarberAvailabilitiesPanel` content | md | — |
| Vacation | `VacationsPanel` content | md | — |

The `BarberAvailabilitiesPanel` and `VacationsPanel` sub-components are unchanged — they move inside a `<Modal>` wrapper without restructuring their internals.

---

## ServicesSection

**File:** `src/components/admin/ServicesSection.tsx`

### State change

```typescript
// Before
const [editingId, setEditingId] = useState<string | null>(null)
const [showAddForm, setShowAddForm] = useState(false)

// After
const [editingService, setEditingService] = useState<Service | null>(null)
const [showAddModal, setShowAddModal] = useState(false)
```

### List row changes

- Remove inline expand: rows are always the compact display card
- **Modifier** button → `setEditingService(service)`
- Delete button removed from the row

### Modals

| Modal | Content | Width | Delete? |
|---|---|---|---|
| Add service | `ServiceForm` | md | — |
| Edit service | `ServiceForm` pre-filled | md | Yes — bottom-left |

`ServiceForm` sub-component is unchanged — it moves inside `<Modal>`.

The `handleToggleActive` quick-toggle button stays on the row (not inside modal) — it's a one-click action, not a form.

---

## LoyaltyRewardsSection

**File:** `src/components/admin/LoyaltyRewardsSection.tsx`

Identical pattern to ServicesSection.

### State change

```typescript
const [editingReward, setEditingReward] = useState<Reward | null>(null)
const [showAddModal, setShowAddModal] = useState(false)
```

### Modals

| Modal | Content | Width | Delete? |
|---|---|---|---|
| Add reward | `RewardForm` | sm | — |
| Edit reward | `RewardForm` pre-filled | sm | Yes — bottom-left |

`RewardForm` sub-component is unchanged.

The `handleToggleActive` quick-toggle button stays on the row.

---

## What Does NOT Change

- `SettingsSection` — no list, no modal needed
- Opening hours UI — stays as-is per explicit user decision
- All server actions — no changes
- `ServiceForm`, `RewardForm`, `BarberAvailabilitiesPanel`, `VacationsPanel` — internal logic unchanged, just relocated inside modal wrappers
- Barber row button labels — same text, same 3 buttons

---

## File Summary

| File | Change |
|---|---|
| `src/components/admin/Modal.tsx` | **New** — shared modal wrapper |
| `src/components/admin/BarbersSection.tsx` | Refactor state + wrap panels in Modal |
| `src/components/admin/ServicesSection.tsx` | Refactor state + wrap ServiceForm in Modal |
| `src/components/admin/LoyaltyRewardsSection.tsx` | Refactor state + wrap RewardForm in Modal |

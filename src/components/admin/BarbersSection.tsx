"use client";

import { useTransition, useState } from "react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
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
  inviteBarber,
  upsertBarber,
  deleteBarber,
  setBarberServices,
  reorderBarbers,
} from "@/actions/admin";
import {
  upsertAvailability,
  deleteAvailability,
  addVacationPeriod,
  deleteVacationRange,
} from "@/actions/availability";
import {
  CalendarDays,
  Eye,
  EyeOff,
  GripVertical,
  Pencil,
  Plane,
} from "lucide-react";
import Modal, { AdminCard, CardIconButton, DeleteIconButton } from "./Modal";

type Barber = {
  id: string;
  bio: string | null;
  is_active: boolean;
  user_id: string;
  salon_id: string;
  users: {
    full_name: string | null;
    email: string;
  } | null;
};

type Availability = {
  id: string;
  barber_id?: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
};

type DayHours = { open: string; close: string };

type Props = {
  salonId: string;
  barbers: Barber[];
  availabilitiesByBarber: Record<string, Availability[]>;
  allServices: { id: string; name: string; category: string | null }[];
  assignedServicesByBarber: Record<string, string[]>;
  exceptionsByBarber: Record<string, { id: string; date: string }[]>;
  openingHours: Record<string, DayHours>;
};

type BarberModal =
  | { type: "add" }
  | { type: "edit"; barberId: string }
  | { type: "availability"; barberId: string }
  | { type: "vacation"; barberId: string }
  | null;

type AddFormState = {
  name: string;
  email: string;
  bio: string;
};

const defaultAddForm: AddFormState = { name: "", email: "", bio: "" };

function getUpcomingVacations(
  exceptions: { id: string; date: string }[],
): { start: Date; end: Date }[] {
  if (!exceptions.length) return [];
  const today = new Date().toISOString().substring(0, 10);
  const upcoming = exceptions
    .map((e) => e.date)
    .filter((d) => d >= today)
    .sort();
  if (!upcoming.length) return [];

  const ranges: { start: Date; end: Date }[] = [];
  let rangeStart = upcoming[0];
  let rangeEnd = upcoming[0];
  for (let i = 1; i < upcoming.length; i++) {
    const prev = new Date(rangeEnd + "T00:00:00Z");
    const curr = new Date(upcoming[i] + "T00:00:00Z");
    if ((curr.getTime() - prev.getTime()) / 86_400_000 === 1) {
      rangeEnd = upcoming[i];
    } else {
      ranges.push({
        start: new Date(rangeStart + "T00:00:00Z"),
        end: new Date(rangeEnd + "T00:00:00Z"),
      });
      rangeStart = upcoming[i];
      rangeEnd = upcoming[i];
    }
  }
  ranges.push({
    start: new Date(rangeStart + "T00:00:00Z"),
    end: new Date(rangeEnd + "T00:00:00Z"),
  });
  return ranges;
}

function formatVacationRange(start: Date, end: Date): string {
  const sameMonth =
    start.getUTCMonth() === end.getUTCMonth() &&
    start.getUTCFullYear() === end.getUTCFullYear();
  if (start.getTime() === end.getTime()) {
    return format(start, "d MMM", { locale: fr });
  }
  if (sameMonth) {
    return `${format(start, "d", { locale: fr })}–${format(end, "d MMM", { locale: fr })}`;
  }
  return `${format(start, "d MMM", { locale: fr })}–${format(end, "d MMM", { locale: fr })}`;
}

const DAYS_FR = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const DAYS_FULL = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: "2px",
  outline: "none",
} as const;

// Compact variant for inline time/date pickers inside list rows
const compactInputStyle: React.CSSProperties = {
  ...inputStyle,
  padding: "0.25rem 0.5rem",
  fontSize: "0.8125rem",
  fontFamily: "var(--font-jost, sans-serif)",
};

export default function BarbersSection({
  salonId,
  barbers,
  availabilitiesByBarber,
  allServices,
  assignedServicesByBarber,
  exceptionsByBarber,
  openingHours,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [addForm, setAddForm] = useState<AddFormState>(defaultAddForm);
  const [modal, setModal] = useState<BarberModal>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [barberOrder, setBarberOrder] = useState<string[]>(() =>
    barbers.map((b) => b.id),
  );
  const sensors = useSensors(useSensor(PointerSensor));

  function handleBarberDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = barberOrder.indexOf(String(active.id));
    const newIndex = barberOrder.indexOf(String(over.id));
    const next = arrayMove(barberOrder, oldIndex, newIndex);
    setBarberOrder(next);
    startTransition(async () => {
      await reorderBarbers(next);
    });
  }

  function handleAddFormChange(field: keyof AddFormState, value: string) {
    setAddForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleToggleBarberActive(b: Barber) {
    startTransition(async () => {
      const result = await upsertBarber({
        id: b.id,
        userId: b.user_id,
        salonId: b.salon_id,
        bio: b.bio ?? undefined,
        isActive: !b.is_active,
      });
      if (result.success) {
        toast.success(b.is_active ? "Coiffeur désactivé." : "Coiffeur activé.");
      } else {
        toast.error("Erreur lors du changement de statut.");
      }
    });
  }

  function handleDeleteBarber(id: string) {
    startTransition(async () => {
      const res = await deleteBarber(id);
      if (res.success) {
        toast.success("Coiffeur supprimé.");
        setConfirmDeleteId(null);
      } else {
        toast.error("Erreur lors de la suppression.");
        setConfirmDeleteId(null);
      }
    });
  }

  function submitAdd() {
    if (!addForm.name.trim() || !addForm.email.trim()) {
      toast.error("Nom et email requis.");
      return;
    }

    startTransition(async () => {
      const result = await inviteBarber({
        name: addForm.name.trim(),
        email: addForm.email.trim(),
        bio: addForm.bio.trim() || undefined,
        salonId,
      });
      if (result.success) {
        toast.success("Invitation envoyée.");
        setModal(null);
        setAddForm(defaultAddForm);
      } else {
        toast.error(result.error ?? "Erreur lors de l'invitation.");
      }
    });
  }

  return (
    <>
      <div className="flex justify-between items-start mb-2">
        <h1
          className="font-serif font-light text-3xl"
          style={{ color: "var(--foreground)" }}
        >
          Coiffeurs
        </h1>
        <button
          onClick={() => {
            setAddForm(defaultAddForm);
            setModal({ type: "add" });
          }}
          disabled={isPending}
          className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          Ajouter un coiffeur
        </button>
      </div>
      <div className="gold-rule mb-8" />

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleBarberDragEnd}
      >
        <SortableContext
          items={barberOrder}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3">
            {barbers.length === 0 && (
              <p
                className="font-sans text-sm"
                style={{ color: "var(--muted-foreground)" }}
              >
                Aucun coiffeur pour l'instant.
              </p>
            )}
            {barberOrder
              .map((id) => barbers.find((b) => b.id === id))
              .filter(Boolean)
              .map((b) => (
                <SortableBarberItem key={b!.id} id={b!.id}>
                  <AdminCard
                    isActive={b!.is_active}
                    name={b!.users?.full_name ?? "—"}
                    actions={
                      <>
                        <CardIconButton
                          onClick={() => handleToggleBarberActive(b!)}
                          disabled={isPending}
                          title={b!.is_active ? "Désactiver" : "Activer"}
                        >
                          {b!.is_active ? (
                            <EyeOff size={14} />
                          ) : (
                            <Eye size={14} />
                          )}
                        </CardIconButton>
                        <CardIconButton
                          onClick={() =>
                            setModal({
                              type: "availability",
                              barberId: b!.id,
                            })
                          }
                          title="Disponibilités"
                        >
                          <CalendarDays size={14} />
                        </CardIconButton>
                        <CardIconButton
                          onClick={() =>
                            setModal({ type: "vacation", barberId: b!.id })
                          }
                          title="Congés"
                        >
                          <Plane size={14} />
                        </CardIconButton>
                        <CardIconButton
                          onClick={() =>
                            setModal({ type: "edit", barberId: b!.id })
                          }
                          title="Modifier"
                        >
                          <Pencil size={14} />
                        </CardIconButton>
                        <DeleteIconButton
                          onClick={() => setConfirmDeleteId(b!.id)}
                          disabled={isPending}
                        />
                      </>
                    }
                  >
                    {b!.bio && (
                      <div
                        className="font-sans text-xs mt-1 line-clamp-2"
                        style={{ color: "var(--muted-foreground)" }}
                      >
                        {b!.bio}
                      </div>
                    )}
                    {(() => {
                      const ranges = getUpcomingVacations(
                        exceptionsByBarber[b!.id] ?? [],
                      ).slice(0, 2);
                      if (!ranges.length) return null;
                      return (
                        <div
                          className="font-sans text-xs mt-1 flex items-center gap-1"
                          style={{ color: "oklch(0.75 0.15 85)" }}
                        >
                          <Plane size={11} />
                          {ranges
                            .map((r) => formatVacationRange(r.start, r.end))
                            .join(" · ")}
                        </div>
                      );
                    })()}
                  </AdminCard>
                </SortableBarberItem>
              ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* Add barber modal */}
      <Modal
        open={modal?.type === "add"}
        onClose={() => {
          setModal(null);
          setAddForm(defaultAddForm);
        }}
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
              style={{
                background: "var(--primary)",
                color: "var(--primary-foreground)",
              }}
            >
              {isPending ? "En cours…" : "Inviter"}
            </button>
            <button
              onClick={() => {
                setModal(null);
                setAddForm(defaultAddForm);
              }}
              disabled={isPending}
              className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
              style={{
                border: "1px solid var(--border)",
                color: "var(--foreground)",
              }}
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
        <Modal open onClose={() => setModal(null)} title="Modifier le coiffeur">
          <BarberInlineEditPanel
            barber={barbers.find((b) => b.id === modal.barberId)!}
            allServices={allServices}
            initialAssignedIds={assignedServicesByBarber[modal.barberId] ?? []}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}

      {/* Delete confirmation modal */}
      <Modal
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title="Supprimer le coiffeur"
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
            onClick={() => handleDeleteBarber(confirmDeleteId!)}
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

function BarberAvailabilitiesPanel({
  barberId,
  initialAvailabilities,
  openingHours,
}: {
  barberId: string;
  initialAvailabilities: Availability[];
  openingHours: Record<string, DayHours>;
}) {
  const hasOpeningHours = Object.keys(openingHours).length > 0;

  function salonHoursForDay(dow: number): DayHours | null {
    if (!hasOpeningHours) return null;
    return openingHours[String(dow)] ?? null;
  }

  function validateTimes(
    dow: number,
    start: string,
    end: string,
  ): string | null {
    if (start >= end) return "L'heure de début doit être avant la fin.";
    const salon = salonHoursForDay(dow);
    if (salon) {
      if (start < salon.open)
        return `Le coiffeur ne peut pas commencer avant l'ouverture du salon (${salon.open}).`;
      if (end > salon.close)
        return `Le coiffeur ne peut pas finir après la fermeture du salon (${salon.close}).`;
    }
    return null;
  }

  const [isPending, startTransition] = useTransition();
  const [availabilities, setAvailabilities] = useState<Availability[]>(
    initialAvailabilities,
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ start: "", end: "" });
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    dayOfWeek: "1",
    start: "09:00",
    end: "18:00",
  });

  // Live-derived validation errors (no saved state needed)
  const addLiveError = showAdd
    ? validateTimes(parseInt(addForm.dayOfWeek, 10), addForm.start, addForm.end)
    : null;

  const usedDays = new Set(availabilities.map((a) => a.day_of_week));
  // If opening hours configured, only allow days where salon is open
  const availableDays = [1, 2, 3, 4, 5, 6, 0].filter(
    (d) =>
      !usedDays.has(d) && (!hasOpeningHours || salonHoursForDay(d) !== null),
  );

  function startEdit(a: Availability) {
    setEditingId(a.id);
    setEditForm({
      start: a.start_time.slice(0, 5),
      end: a.end_time.slice(0, 5),
    });
  }

  function handleSave(a: Availability) {
    if (validateTimes(a.day_of_week, editForm.start, editForm.end)) return;
    startTransition(async () => {
      const result = await upsertAvailability({
        barberId,
        dayOfWeek: a.day_of_week,
        startTime: editForm.start,
        endTime: editForm.end,
        id: a.id,
      });
      if (result.success) {
        setAvailabilities((prev) =>
          prev.map((x) =>
            x.id === a.id
              ? { ...x, start_time: editForm.start, end_time: editForm.end }
              : x,
          ),
        );
        setEditingId(null);
        toast.success("Disponibilité enregistrée.");
      } else {
        toast.error("Erreur lors de la sauvegarde.");
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteAvailability(id);
      if (result.success) {
        setAvailabilities((prev) => prev.filter((a) => a.id !== id));
        toast.success("Disponibilité supprimée.");
      } else {
        toast.error("Erreur lors de la suppression.");
      }
    });
  }

  function handleAdd() {
    if (addLiveError) return;
    const dow = parseInt(addForm.dayOfWeek, 10);
    startTransition(async () => {
      await upsertAvailability({
        barberId,
        dayOfWeek: dow,
        startTime: addForm.start,
        endTime: addForm.end,
      });
      setAvailabilities((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          barber_id: barberId,
          day_of_week: dow,
          start_time: addForm.start,
          end_time: addForm.end,
        },
      ]);
      setShowAdd(false);
      setAddForm({
        dayOfWeek: String(availableDays[1] ?? 1),
        start: "09:00",
        end: "18:00",
      });
      toast.success("Disponibilité ajoutée.");
    });
  }

  const sorted = [...availabilities].sort((a, b) => {
    const ord = (d: number) => (d === 0 ? 7 : d);
    return ord(a.day_of_week) - ord(b.day_of_week);
  });

  return (
    <div>
      {sorted.length === 0 && !showAdd && (
        <p
          className="font-sans text-sm mb-3"
          style={{ color: "var(--muted-foreground)" }}
        >
          Aucune disponibilité configurée.
        </p>
      )}

      <div className="space-y-1.5 mb-3">
        {sorted.map((a) => {
          const salon = salonHoursForDay(a.day_of_week);
          const outOfRange =
            salon &&
            (a.start_time.slice(0, 5) < salon.open ||
              a.end_time.slice(0, 5) > salon.close);
          return editingId === a.id ? (
            <div key={a.id} className="space-y-1">
              <div className="flex items-center gap-3">
                <span
                  className="font-sans text-xs w-8 shrink-0"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  {DAYS_FR[a.day_of_week]}
                </span>
                <input
                  type="time"
                  value={editForm.start}
                  min={salon?.open}
                  max={salon?.close}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, start: e.target.value }))
                  }
                  style={compactInputStyle}
                />
                <span
                  className="font-sans text-xs"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  —
                </span>
                <input
                  type="time"
                  value={editForm.end}
                  min={salon?.open}
                  max={salon?.close}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, end: e.target.value }))
                  }
                  style={compactInputStyle}
                />
                <button
                  onClick={() => handleSave(a)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-3 py-1 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{
                    background: "var(--primary)",
                    color: "var(--primary-foreground)",
                  }}
                >
                  OK
                </button>
                <button
                  onClick={() => setEditingId(null)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-3 py-1 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--border)",
                    color: "var(--foreground)",
                  }}
                >
                  ✕
                </button>
              </div>
              {(() => {
                const liveErr = validateTimes(
                  a.day_of_week,
                  editForm.start,
                  editForm.end,
                );
                return liveErr ? (
                  <p
                    className="font-sans text-xs"
                    style={{
                      color: "var(--destructive)",
                      paddingLeft: "2.75rem",
                    }}
                  >
                    {liveErr}
                  </p>
                ) : null;
              })()}
            </div>
          ) : (
            <div key={a.id} className="space-y-0.5">
              <div className="flex items-center gap-3">
                <span
                  className="font-sans text-xs w-8 shrink-0"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  {DAYS_FR[a.day_of_week]}
                </span>
                <span
                  className="font-sans text-sm"
                  style={{ color: "var(--foreground)" }}
                >
                  {a.start_time.slice(0, 5)} — {a.end_time.slice(0, 5)}
                </span>
                {outOfRange && (
                  <span
                    className="font-sans text-xs px-1.5 py-0.5"
                    style={{
                      background: "oklch(0.55 0.20 25 / 0.1)",
                      color: "oklch(0.55 0.20 25)",
                      borderRadius: "2px",
                    }}
                  >
                    hors horaires salon
                  </span>
                )}
                <button
                  onClick={() => startEdit(a)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-3 py-1 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--border)",
                    color: "var(--foreground)",
                  }}
                >
                  Modifier
                </button>
                <button
                  onClick={() => handleDelete(a.id)}
                  disabled={isPending}
                  className="font-sans text-xs tracking-widest uppercase px-3 py-1 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
                  style={{
                    border: "1px solid var(--destructive)",
                    color: "var(--destructive)",
                  }}
                >
                  Supprimer
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {!hasOpeningHours ? (
        <p
          className="font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          Configurez d'abord les horaires d'ouverture dans{" "}
          <strong style={{ color: "var(--foreground)" }}>Paramètres</strong>.
        </p>
      ) : showAdd ? (
        <div className="space-y-1 mt-2">
          <div className="flex items-center gap-3">
            <select
              value={addForm.dayOfWeek}
              onChange={(e) =>
                setAddForm((f) => ({ ...f, dayOfWeek: e.target.value }))
              }
              style={{ ...compactInputStyle, paddingRight: "0.5rem" }}
            >
              {availableDays.map((d) => (
                <option key={d} value={d}>
                  {DAYS_FULL[d]}
                </option>
              ))}
            </select>
            {(() => {
              const salon = salonHoursForDay(parseInt(addForm.dayOfWeek, 10));
              return (
                <>
                  <input
                    type="time"
                    value={addForm.start}
                    min={salon?.open}
                    max={salon?.close}
                    onChange={(e) =>
                      setAddForm((f) => ({ ...f, start: e.target.value }))
                    }
                    style={compactInputStyle}
                  />
                  <span
                    className="font-sans text-xs"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    —
                  </span>
                  <input
                    type="time"
                    value={addForm.end}
                    min={salon?.open}
                    max={salon?.close}
                    onChange={(e) =>
                      setAddForm((f) => ({ ...f, end: e.target.value }))
                    }
                    style={compactInputStyle}
                  />
                  {salon && (
                    <span
                      className="font-sans text-xs"
                      style={{ color: "var(--muted-foreground)" }}
                    >
                      ({salon.open} – {salon.close})
                    </span>
                  )}
                </>
              );
            })()}
            <button
              onClick={handleAdd}
              disabled={
                isPending || availableDays.length === 0 || !!addLiveError
              }
              className="font-sans text-xs tracking-widest uppercase px-3 py-1 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{
                background: "var(--primary)",
                color: "var(--primary-foreground)",
              }}
            >
              Ajouter
            </button>
            <button
              onClick={() => setShowAdd(false)}
              disabled={isPending}
              className="font-sans text-xs tracking-widest uppercase px-3 py-1 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
              style={{
                border: "1px solid var(--border)",
                color: "var(--foreground)",
              }}
            >
              Annuler
            </button>
          </div>
          {addLiveError && (
            <p
              className="font-sans text-xs"
              style={{ color: "var(--destructive)" }}
            >
              {addLiveError}
            </p>
          )}
        </div>
      ) : (
        availableDays.length > 0 && (
          <button
            onClick={() => {
              setShowAdd(true);
              setAddForm((f) => ({
                ...f,
                dayOfWeek: String(availableDays[0]),
              }));
            }}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{ color: "var(--muted-foreground)" }}
          >
            + Ajouter un jour
          </button>
        )
      )}
    </div>
  );
}

function BarberInlineEditPanel({
  barber,
  allServices,
  initialAssignedIds,
  onClose,
}: {
  barber: Barber;
  allServices: { id: string; name: string; category: string | null }[];
  initialAssignedIds: string[];
  onClose: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [bio, setBio] = useState(barber.bio ?? "");
  const [selected, setSelected] = useState<Set<string>>(
    new Set(initialAssignedIds),
  );

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function handleSave() {
    startTransition(async () => {
      const [profileRes, servicesRes] = await Promise.all([
        upsertBarber({
          id: barber.id,
          userId: barber.user_id,
          salonId: barber.salon_id,
          bio: bio.trim() || undefined,
        }),
        setBarberServices(barber.id, Array.from(selected)),
      ]);
      if (profileRes.success && servicesRes.success) {
        toast.success("Coiffeur mis à jour.");
        onClose();
      } else {
        toast.error("Erreur lors de la mise à jour.");
      }
    });
  }

  return (
    <div>
      <div className="space-y-4">
        <div>
          <label
            className="block font-sans text-xs tracking-widest uppercase mb-1"
            style={{ color: "var(--muted-foreground)" }}
          >
            Bio
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            disabled={isPending}
            rows={3}
            placeholder="Présentation du coiffeur…"
            className="w-full font-sans text-sm px-3 py-2"
            style={inputStyle}
          />
        </div>

        {allServices.length > 0 && (
          <div className="space-y-3">
            <div
              className="font-sans text-xs tracking-widest uppercase"
              style={{ color: "var(--muted-foreground)" }}
            >
              Prestations proposées
            </div>
            {(() => {
              const CATEGORY_ORDER = [
                "Cheveux",
                "Formules",
                "Barbe",
                "Soins du visage",
                "Locks",
              ];
              const grouped: Record<
                string,
                { id: string; name: string; category: string | null }[]
              > = {};
              for (const s of allServices) {
                const cat = s.category ?? "Autres";
                if (!grouped[cat]) grouped[cat] = [];
                grouped[cat].push(s);
              }
              const orderedCats = [
                ...CATEGORY_ORDER.filter((c) => grouped[c]),
                ...Object.keys(grouped).filter(
                  (c) => !CATEGORY_ORDER.includes(c),
                ),
              ];
              return orderedCats.map((cat) => (
                <div key={cat}>
                  <div
                    className="font-sans text-xs tracking-widest uppercase mb-1.5"
                    style={{ color: "var(--muted-foreground)", opacity: 0.6 }}
                  >
                    {cat}
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                    {grouped[cat].map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selected.has(s.id)}
                          onChange={() => toggle(s.id)}
                          disabled={isPending}
                          className="h-4 w-4 shrink-0"
                        />
                        <span
                          className="font-sans text-sm leading-tight"
                          style={{ color: "var(--foreground)" }}
                        >
                          {s.name}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ));
            })()}
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              background: "var(--primary)",
              color: "var(--primary-foreground)",
            }}
          >
            {isPending ? "En cours…" : "Enregistrer"}
          </button>
          <button
            onClick={onClose}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{
              border: "1px solid var(--border)",
              color: "var(--foreground)",
            }}
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

// Group consecutive dates into ranges for display
function groupDatesIntoRanges(
  exceptions: { id: string; date: string }[],
): { start: string; end: string; ids: string[] }[] {
  const sorted = [...exceptions].sort((a, b) => a.date.localeCompare(b.date));
  const ranges: { start: string; end: string; ids: string[] }[] = [];
  for (const ex of sorted) {
    const last = ranges[ranges.length - 1];
    if (
      last &&
      new Date(ex.date).getTime() - new Date(last.end).getTime() === 86400_000
    ) {
      last.end = ex.date;
      last.ids.push(ex.id);
    } else {
      ranges.push({ start: ex.date, end: ex.date, ids: [ex.id] });
    }
  }
  return ranges;
}

function VacationsPanel({
  barberId,
  initialExceptions,
}: {
  barberId: string;
  initialExceptions: { id: string; date: string }[];
}) {
  const [isPending, startTransition] = useTransition();
  const [exceptions, setExceptions] = useState(initialExceptions);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const today = new Date().toISOString().substring(0, 10);
  const ranges = groupDatesIntoRanges(exceptions);

  function handleAdd() {
    if (!startDate || !endDate || endDate < startDate) return;
    startTransition(async () => {
      const res = await addVacationPeriod({ barberId, startDate, endDate });
      if (res.success) {
        // Regenerate local state: remove old dates in range, add new ones
        const newDates: { id: string; date: string }[] = [];
        let cur = new Date(startDate + "T00:00:00Z");
        const end = new Date(endDate + "T00:00:00Z");
        while (cur <= end) {
          newDates.push({
            id: crypto.randomUUID(),
            date: cur.toISOString().substring(0, 10),
          });
          cur = new Date(cur.getTime() + 86400_000);
        }
        setExceptions((prev) => {
          const existing = prev.filter(
            (e) => e.date < startDate || e.date > endDate,
          );
          return [...existing, ...newDates].sort((a, b) =>
            a.date.localeCompare(b.date),
          );
        });
        setStartDate("");
        setEndDate("");
        toast.success("Période de congé ajoutée.");
      } else {
        toast.error("Erreur lors de l'ajout.");
      }
    });
  }

  function handleDelete(start: string, end: string) {
    startTransition(async () => {
      const res = await deleteVacationRange({
        barberId,
        startDate: start,
        endDate: end,
      });
      if (res.success) {
        setExceptions((prev) =>
          prev.filter((e) => e.date < start || e.date > end),
        );
        toast.success("Congé supprimé.");
      } else {
        toast.error("Erreur lors de la suppression.");
      }
    });
  }

  return (
    <div>
      {ranges.length === 0 && (
        <p
          className="font-sans text-sm mb-3"
          style={{ color: "var(--muted-foreground)" }}
        >
          Aucun congé planifié.
        </p>
      )}

      <div className="space-y-1.5 mb-3">
        {ranges.map((r) => (
          <div key={r.start} className="flex items-center gap-3">
            <span
              className="font-sans text-sm"
              style={{ color: "var(--foreground)" }}
            >
              {r.start === r.end
                ? format(new Date(r.start + "T00:00:00Z"), "d MMMM yyyy", {
                    locale: fr,
                  })
                : `${format(new Date(r.start + "T00:00:00Z"), "d MMM", { locale: fr })} — ${format(new Date(r.end + "T00:00:00Z"), "d MMM yyyy", { locale: fr })}`}
            </span>
            <button
              onClick={() => handleDelete(r.start, r.end)}
              disabled={isPending}
              className="font-sans text-xs tracking-widest uppercase px-3 py-1 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50"
              style={{
                border: "1px solid var(--destructive)",
                color: "var(--destructive)",
              }}
            >
              Supprimer
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span
          className="font-sans text-xs"
          style={{ color: "var(--muted-foreground)" }}
        >
          Du
        </span>
        <input
          type="date"
          value={startDate}
          min={today}
          onChange={(e) => {
            setStartDate(e.target.value);
            if (endDate && e.target.value > endDate) setEndDate(e.target.value);
          }}
          style={compactInputStyle}
        />
        <span
          className="font-sans text-xs"
          style={{ color: "var(--muted-foreground)" }}
        >
          au
        </span>
        <input
          type="date"
          value={endDate}
          min={startDate || today}
          onChange={(e) => setEndDate(e.target.value)}
          style={compactInputStyle}
        />
        <button
          onClick={handleAdd}
          disabled={isPending || !startDate || !endDate || endDate < startDate}
          className="font-sans text-xs tracking-widest uppercase px-3 py-1 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
          }}
        >
          Ajouter
        </button>
      </div>
    </div>
  );
}

function SortableBarberItem({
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

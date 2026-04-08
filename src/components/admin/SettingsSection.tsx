"use client";

import { useTransition, useState } from "react";
import { toast } from "sonner";
import {
  upsertSalonSettings,
  addShopClosure,
  deleteShopClosure,
} from "@/actions/admin";

type DayHours = { open: string; close: string };
type OpeningHours = Record<string, DayHours>;

type Salon = {
  id: string;
  name: string | null;
  address: string | null;
  phone: string | null;
  cancellation_window_hours: number | null;
  opening_hours: OpeningHours;
};

type ShopClosure = {
  id: string;
  start_date: string;
  end_date: string;
  note: string | null;
};

type Props = {
  salon: Salon;
  salonId: string;
  shopClosures: ShopClosure[];
};

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
  borderRadius: "2px",
  outline: "none",
} as const;

// Mon → Sun display order (0 = Sunday)
const WEEK_DAYS = [
  { key: "1", label: "Lundi" },
  { key: "2", label: "Mardi" },
  { key: "3", label: "Mercredi" },
  { key: "4", label: "Jeudi" },
  { key: "5", label: "Vendredi" },
  { key: "6", label: "Samedi" },
  { key: "0", label: "Dimanche" },
];

const DEFAULT_HOURS: DayHours = { open: "09:00", close: "19:00" };

export default function SettingsSection({
  salon,
  salonId,
  shopClosures,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(salon.name ?? "");
  const [address, setAddress] = useState(salon.address ?? "");
  const [phone, setPhone] = useState(salon.phone ?? "");
  const [cancellationWindowHours, setCancellationWindowHours] = useState(
    String(salon.cancellation_window_hours ?? 24),
  );
  const [openingHours, setOpeningHours] = useState<OpeningHours>(
    salon.opening_hours ?? {},
  );
  const [closureStart, setClosureStart] = useState("");
  const [closureEnd, setClosureEnd] = useState("");
  const [closureNote, setClosureNote] = useState("");
  const [closurePending, startClosureTransition] = useTransition();

  function handleAddClosure() {
    if (!closureStart || !closureEnd) {
      return;
    }
    startClosureTransition(async () => {
      const result = await addShopClosure({
        salonId,
        startDate: closureStart,
        endDate: closureEnd,
        note: closureNote.trim() || undefined,
      });
      if (result.success) {
        setClosureStart("");
        setClosureEnd("");
        setClosureNote("");
        toast.success("Fermeture ajoutée.");
      } else {
        toast.error("Erreur lors de l'ajout.");
      }
    });
  }

  function handleDeleteClosure(id: string) {
    startClosureTransition(async () => {
      await deleteShopClosure(id);
      toast.success("Fermeture supprimée.");
    });
  }

  function toggleDay(key: string, enabled: boolean) {
    setOpeningHours((prev) => {
      if (!enabled) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: DEFAULT_HOURS };
    });
  }

  function setDayHours(key: string, field: "open" | "close", value: string) {
    setOpeningHours((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? DEFAULT_HOURS), [field]: value },
    }));
  }

  function handleSave() {
    const hours = parseInt(cancellationWindowHours, 10);
    if (isNaN(hours) || hours < 0) {
      toast.error("Le délai d'annulation doit être un nombre positif.");
      return;
    }

    // Validate opening hours: open must be before close
    for (const [key, h] of Object.entries(openingHours)) {
      if (h.open >= h.close) {
        const day = WEEK_DAYS.find((d) => d.key === key)?.label ?? key;
        toast.error(
          `${day} : l'heure d'ouverture doit être avant la fermeture.`,
        );
        return;
      }
    }

    startTransition(async () => {
      const result = await upsertSalonSettings({
        id: salon.id,
        name: name.trim() || undefined,
        address: address.trim() || undefined,
        phone: phone.trim() || undefined,
        cancellationWindowHours: hours,
        openingHours,
      });
      if (result.success) {
        toast.success("Paramètres enregistrés.");
      } else {
        toast.error("Erreur lors de la sauvegarde.");
      }
    });
  }

  return (
    <div>
      <h1
        className="font-serif font-light text-3xl mb-2"
        style={{ color: "var(--foreground)" }}
      >
        Paramètres du salon
      </h1>
      <div className="gold-rule mb-8" />

      <div className="space-y-6">
        {/* General info */}
        <div
          className="p-6 space-y-5"
          style={{
            background: "var(--card)",
            border: "1px solid var(--border)",
            borderRadius: "2px",
          }}
        >
          <h2
            className="font-sans text-xs tracking-widest uppercase"
            style={{ color: "var(--muted-foreground)" }}
          >
            Informations générales
          </h2>
          <div>
            <label
              htmlFor="salon-name"
              className="block font-sans text-xs tracking-widest uppercase mb-1"
              style={{ color: "var(--muted-foreground)" }}
            >
              Nom du salon
            </label>
            <input
              id="salon-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mon salon"
              disabled={isPending}
              className="w-full font-sans text-sm px-3 py-2"
              style={inputStyle}
            />
          </div>
          <div>
            <label
              htmlFor="salon-address"
              className="block font-sans text-xs tracking-widest uppercase mb-1"
              style={{ color: "var(--muted-foreground)" }}
            >
              Adresse
            </label>
            <input
              id="salon-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="1 rue Exemple, Paris"
              disabled={isPending}
              className="w-full font-sans text-sm px-3 py-2"
              style={inputStyle}
            />
          </div>
          <div>
            <label
              htmlFor="salon-phone"
              className="block font-sans text-xs tracking-widest uppercase mb-1"
              style={{ color: "var(--muted-foreground)" }}
            >
              Téléphone
            </label>
            <input
              id="salon-phone"
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+33 1 23 45 67 89"
              disabled={isPending}
              className="w-full font-sans text-sm px-3 py-2"
              style={inputStyle}
            />
          </div>
          <div>
            <label
              htmlFor="cancellation-hours"
              className="block font-sans text-xs tracking-widest uppercase mb-1"
              style={{ color: "var(--muted-foreground)" }}
            >
              Délai annulation gratuite (heures)
            </label>
            <input
              id="cancellation-hours"
              type="number"
              min={0}
              value={cancellationWindowHours}
              onChange={(e) => setCancellationWindowHours(e.target.value)}
              placeholder="24"
              disabled={isPending}
              className="w-full font-sans text-sm px-3 py-2"
              style={inputStyle}
            />
          </div>
        </div>

        {/* Opening hours */}
        <div
          style={{
            background: "var(--card)",
            border: "1px solid var(--border)",
            borderRadius: "2px",
          }}
        >
          <div className="p-6 pb-4">
            <h2
              className="font-sans text-xs tracking-widest uppercase mb-1"
              style={{ color: "var(--muted-foreground)" }}
            >
              Horaires d'ouverture
            </h2>
            <p
              className="font-sans text-xs"
              style={{ color: "var(--muted-foreground)" }}
            >
              Les coiffeurs ne peuvent pas être disponibles en dehors de ces
              horaires.
            </p>
          </div>
          <div style={{ borderTop: "1px solid var(--border)" }}>
            {WEEK_DAYS.map(({ key, label }) => {
              const isOpen = key in openingHours;
              const hours = openingHours[key] ?? DEFAULT_HOURS;
              return (
                <div
                  key={key}
                  className="flex items-center gap-3 px-4 py-1"
                  style={{ borderBottom: "1px solid var(--border)" }}
                >
                  {/* Toggle */}
                  <button
                    type="button"
                    onClick={() => toggleDay(key, !isOpen)}
                    disabled={isPending}
                    className="flex-shrink-0 flex items-center justify-center"
                    style={{ width: 44, height: 44 }}
                    aria-label={isOpen ? "Fermer" : "Ouvrir"}
                  >
                    <span
                      className="relative flex-shrink-0"
                      style={{ width: 36, height: 20, display: "block" }}
                    >
                      <span
                        className="absolute inset-0 rounded-full transition-colors"
                        style={{
                          background: isOpen ? "var(--gold)" : "var(--muted)",
                        }}
                      />
                      <span
                        className="absolute top-0.5 block rounded-full transition-transform"
                        style={{
                          width: 16,
                          height: 16,
                          background: "#fff",
                          left: isOpen ? "calc(100% - 18px)" : 2,
                          boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                        }}
                      />
                    </span>
                  </button>

                  {/* Day label */}
                  <span
                    className="font-sans text-sm w-20 flex-shrink-0"
                    style={{
                      color: isOpen
                        ? "var(--foreground)"
                        : "var(--muted-foreground)",
                    }}
                  >
                    {label}
                  </span>

                  {isOpen ? (
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <input
                        type="time"
                        value={hours.open}
                        onChange={(e) =>
                          setDayHours(key, "open", e.target.value)
                        }
                        disabled={isPending}
                        className="font-sans text-sm px-2 py-1 w-20 min-w-0"
                        style={inputStyle}
                      />
                      <span
                        className="font-sans text-xs"
                        style={{ color: "var(--muted-foreground)" }}
                      >
                        –
                      </span>
                      <input
                        type="time"
                        value={hours.close}
                        onChange={(e) =>
                          setDayHours(key, "close", e.target.value)
                        }
                        disabled={isPending}
                        className="font-sans text-sm px-2 py-1 w-20 min-w-0"
                        style={inputStyle}
                      />
                    </div>
                  ) : (
                    <span
                      className="font-sans text-xs tracking-widest uppercase"
                      style={{ color: "var(--muted-foreground)" }}
                    >
                      Fermé
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="p-6 pt-4" />
        </div>

        {/* Shop closures */}
        <div
          className="p-6 space-y-5"
          style={{
            background: "var(--card)",
            border: "1px solid var(--border)",
            borderRadius: "2px",
          }}
        >
          <div>
            <h2
              className="font-sans text-xs tracking-widest uppercase mb-1"
              style={{ color: "var(--muted-foreground)" }}
            >
              Fermetures exceptionnelles
            </h2>
            <p
              className="font-sans text-xs"
              style={{ color: "var(--muted-foreground)" }}
            >
              Aucune réservation ne pourra être prise pendant ces périodes.
            </p>
          </div>

          {shopClosures.length > 0 && (
            <div className="space-y-2">
              {shopClosures.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                  style={{
                    background: "var(--background)",
                    border: "1px solid var(--border)",
                    borderRadius: "2px",
                  }}
                >
                  <div className="min-w-0">
                    <span
                      className="font-sans text-sm"
                      style={{ color: "var(--foreground)" }}
                    >
                      {new Date(c.start_date + "T12:00:00").toLocaleDateString(
                        "fr-FR",
                        { day: "numeric", month: "short", year: "numeric" },
                      )}
                      {c.start_date !== c.end_date && (
                        <>
                          {" → "}
                          {new Date(
                            c.end_date + "T12:00:00",
                          ).toLocaleDateString("fr-FR", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </>
                      )}
                    </span>
                    {c.note && (
                      <span
                        className="font-sans text-xs ml-3 italic"
                        style={{ color: "var(--muted-foreground)" }}
                      >
                        {c.note}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleDeleteClosure(c.id)}
                    disabled={closurePending}
                    className="font-sans text-xs tracking-widest uppercase px-3 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-50 flex-shrink-0"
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
          )}

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="closure-start"
                  className="block font-sans text-xs tracking-widest uppercase mb-1"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Du
                </label>
                <input
                  id="closure-start"
                  type="date"
                  value={closureStart}
                  onChange={(e) => {
                    setClosureStart(e.target.value);
                    if (!closureEnd || e.target.value > closureEnd) {
                      setClosureEnd(e.target.value);
                    }
                  }}
                  disabled={closurePending}
                  className="w-full font-sans text-sm px-3 py-2"
                  style={inputStyle}
                />
              </div>
              <div>
                <label
                  htmlFor="closure-end"
                  className="block font-sans text-xs tracking-widest uppercase mb-1"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Au
                </label>
                <input
                  id="closure-end"
                  type="date"
                  value={closureEnd}
                  min={closureStart}
                  onChange={(e) => setClosureEnd(e.target.value)}
                  disabled={closurePending}
                  className="w-full font-sans text-sm px-3 py-2"
                  style={inputStyle}
                />
              </div>
            </div>
            <input
              type="text"
              value={closureNote}
              onChange={(e) => setClosureNote(e.target.value)}
              placeholder="Motif (optionnel) — ex: Fermeture de Noël"
              disabled={closurePending}
              className="w-full font-sans text-sm px-3 py-2"
              style={inputStyle}
            />
            <button
              onClick={handleAddClosure}
              disabled={closurePending || !closureStart || !closureEnd}
              className="font-sans text-xs tracking-widest uppercase px-5 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{
                background: "var(--primary)",
                color: "var(--primary-foreground)",
              }}
            >
              {closurePending ? "En cours…" : "Ajouter une fermeture"}
            </button>
          </div>
        </div>

        <div>
          <button
            onClick={handleSave}
            disabled={isPending}
            className="font-sans text-xs tracking-widest uppercase px-6 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              background: "var(--primary)",
              color: "var(--primary-foreground)",
            }}
          >
            {isPending ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}

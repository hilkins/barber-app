"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import StampCard from "@/components/StampCard";
import { updateProfile } from "@/actions/profile";
import {
  cancelBooking,
  rescheduleBooking,
  getAvailableSlots,
} from "@/actions/booking";

const STATUS_STYLES: Record<
  string,
  { label: string; bg: string; color: string }
> = {
  confirmed: {
    label: "Confirmé",
    bg: "oklch(0.96 0.04 78)",
    color: "oklch(0.50 0.08 78)",
  },
  completed: {
    label: "Terminé",
    bg: "var(--muted)",
    color: "var(--muted-foreground)",
  },
  cancelled: {
    label: "Annulé",
    bg: "oklch(0.97 0.02 27)",
    color: "oklch(0.55 0.18 27)",
  },
  no_show: {
    label: "No-show",
    bg: "oklch(0.96 0.04 50)",
    color: "oklch(0.55 0.10 50)",
  },
  no_show_failed: {
    label: "No-show ⚠",
    bg: "oklch(0.96 0.04 50)",
    color: "oklch(0.55 0.10 50)",
  },
  pending: {
    label: "En attente",
    bg: "oklch(0.97 0.02 78)",
    color: "oklch(0.55 0.08 78)",
  },
};

const MUTED: React.CSSProperties = { color: "var(--muted-foreground)" };
const CARD: React.CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
};

type Tab = "reservations" | "fidelite" | "compte";

interface Props {
  user: any;
  bookings: any[];
  loyaltyCard: any | null;
  rewards: any[];
  defaultTab: string;
}

type RescheduleState = {
  bookingId: string;
  barberId: string;
  serviceId: string;
  date: string;
  slots: { start: string; startISO: string }[];
  loadingSlots: boolean;
};

export default function AccountTabs({
  user,
  bookings,
  loyaltyCard,
  rewards,
  defaultTab,
}: Props) {
  const validTabs: Tab[] = ["reservations", "fidelite", "compte"];
  const [tab, setTab] = useState<Tab>(
    validTabs.includes(defaultTab as Tab)
      ? (defaultTab as Tab)
      : "reservations",
  );
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [phone, setPhone] = useState(user.phone ?? "");
  const [smsOptIn, setSmsOptIn] = useState(user.sms_opt_in ?? false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [reschedule, setReschedule] = useState<RescheduleState | null>(null);

  function changeTab(t: Tab) {
    setTab(t);
    router.replace(`/account?tab=${t}`, { scroll: false });
  }

  function saveProfile() {
    startTransition(async () => {
      const res = await updateProfile({ phone, smsOptIn });
      if (res.success) toast.success("Profil mis à jour");
      else toast.error("Erreur lors de la sauvegarde");
    });
  }

  function confirmCancel(bookingId: string) {
    startTransition(async () => {
      const res = await cancelBooking(bookingId);
      if ("error" in res) toast.error(res.error);
      else {
        toast.success("Rendez-vous annulé");
        setCancellingId(null);
        router.refresh();
      }
    });
  }

  async function loadSlots(state: RescheduleState, date: string) {
    setReschedule({ ...state, date, loadingSlots: true, slots: [] });
    const res = await getAvailableSlots(
      state.barberId,
      state.serviceId,
      date,
      state.bookingId,
    );
    setReschedule((s) =>
      s ? { ...s, date, loadingSlots: false, slots: res.slots } : null,
    );
  }

  function confirmReschedule(newStartAt: string) {
    if (!reschedule) return;
    startTransition(async () => {
      const res = await rescheduleBooking(reschedule.bookingId, newStartAt);
      if ("error" in res) toast.error(res.error);
      else {
        toast.success("Rendez-vous déplacé");
        setReschedule(null);
        router.refresh();
      }
    });
  }

  const isUpcoming = (b: any) =>
    ["confirmed", "pending"].includes(b.status) &&
    new Date(b.start_at) > new Date();

  const TABS = [
    { id: "reservations" as Tab, label: "Réservations" },
    { id: "fidelite" as Tab, label: "Fidélité" },
    { id: "compte" as Tab, label: "Mon compte" },
  ];

  return (
    <div>
      {/* Page heading */}
      <div className="mb-8">
        <h1
          className="font-serif font-light text-3xl mb-1"
          style={{ color: "var(--foreground)" }}
        >
          Mon espace
        </h1>
        <div className="gold-rule" />
      </div>

      {/* Tabs */}
      <div
        className="flex gap-0 mb-8"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => changeTab(id)}
            className="font-sans text-sm px-5 py-3 -mb-px transition-colors whitespace-nowrap"
            style={{
              color:
                tab === id ? "var(--foreground)" : "var(--muted-foreground)",
              borderBottom:
                tab === id ? "2px solid var(--gold)" : "2px solid transparent",
              fontWeight: tab === id ? 500 : 400,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Réservations */}
      {tab === "reservations" && (
        <div className="space-y-3">
          {bookings.length === 0 ? (
            <p className="font-sans text-sm text-center py-10" style={MUTED}>
              Aucune réservation pour le moment.
            </p>
          ) : (
            bookings.map((b: any) => {
              const s = STATUS_STYLES[b.status] ?? STATUS_STYLES.completed;
              const upcoming = isUpcoming(b);
              const isCancelling = cancellingId === b.id;
              const isRescheduling = reschedule?.bookingId === b.id;

              return (
                <div key={b.id} className="p-4" style={CARD}>
                  <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0">
                      <div
                        className="font-sans font-medium text-sm"
                        style={{ color: "var(--foreground)" }}
                      >
                        {b.services?.name}
                      </div>
                      <div className="font-sans text-sm mt-0.5" style={MUTED}>
                        {b.barbers?.users?.full_name}
                      </div>
                      <div
                        className="font-sans text-xs mt-1"
                        style={{
                          color: "var(--muted-foreground)",
                          opacity: 0.8,
                        }}
                      >
                        {format(parseISO(b.start_at), "d MMMM yyyy à HH:mm", {
                          locale: fr,
                        })}
                      </div>
                    </div>
                    <span
                      className="font-sans text-xs px-2.5 py-1 rounded-sm whitespace-nowrap flex-shrink-0"
                      style={{ background: s.bg, color: s.color }}
                    >
                      {s.label}
                    </span>
                  </div>

                  {upcoming && !isCancelling && !isRescheduling && (
                    <div
                      className="flex gap-2 mt-3 pt-3"
                      style={{ borderTop: "1px solid var(--border)" }}
                    >
                      <button
                        className="font-sans text-xs px-3 py-1.5 rounded-sm transition-opacity hover:opacity-80"
                        style={{
                          background: "var(--muted)",
                          color: "var(--foreground)",
                          border: "1px solid var(--border)",
                        }}
                        onClick={() => {
                          const state: RescheduleState = {
                            bookingId: b.id,
                            barberId: b.barbers?.id ?? b.barber_id,
                            serviceId: b.services?.id ?? b.service_id,
                            date: new Date().toISOString().slice(0, 10),
                            slots: [],
                            loadingSlots: false,
                          };
                          setReschedule(state);
                        }}
                      >
                        Déplacer
                      </button>
                      <button
                        className="font-sans text-xs px-3 py-1.5 rounded-sm transition-opacity hover:opacity-80"
                        style={{
                          background: "oklch(0.97 0.02 27)",
                          color: "oklch(0.55 0.18 27)",
                          border: "1px solid oklch(0.90 0.04 27)",
                        }}
                        onClick={() => setCancellingId(b.id)}
                      >
                        Annuler
                      </button>
                    </div>
                  )}

                  {isCancelling && (
                    <div
                      className="mt-3 pt-3 space-y-3"
                      style={{ borderTop: "1px solid var(--border)" }}
                    >
                      <p className="font-sans text-sm" style={MUTED}>
                        Confirmer l&apos;annulation de ce rendez-vous ?
                      </p>
                      <div className="flex gap-2">
                        <button
                          className="font-sans text-xs px-3 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-40"
                          style={{
                            background: "oklch(0.55 0.18 27)",
                            color: "white",
                          }}
                          disabled={isPending}
                          onClick={() => confirmCancel(b.id)}
                        >
                          {isPending ? "Annulation…" : "Confirmer"}
                        </button>
                        <button
                          className="font-sans text-xs px-3 py-1.5 rounded-sm transition-opacity hover:opacity-80"
                          style={{
                            background: "var(--muted)",
                            color: "var(--foreground)",
                            border: "1px solid var(--border)",
                          }}
                          onClick={() => setCancellingId(null)}
                        >
                          Retour
                        </button>
                      </div>
                    </div>
                  )}

                  {isRescheduling && reschedule && (
                    <div
                      className="mt-3 pt-3 space-y-3"
                      style={{ borderTop: "1px solid var(--border)" }}
                    >
                      <div className="flex items-center gap-3">
                        <label
                          className="font-sans text-xs tracking-widest uppercase"
                          style={MUTED}
                        >
                          Nouvelle date
                        </label>
                        <Input
                          type="date"
                          className="w-40 rounded-sm font-sans text-sm"
                          value={reschedule.date}
                          min={new Date().toISOString().slice(0, 10)}
                          onChange={(e) =>
                            loadSlots(reschedule, e.target.value)
                          }
                        />
                      </div>
                      {reschedule.loadingSlots && (
                        <p className="font-sans text-sm" style={MUTED}>
                          Chargement des créneaux…
                        </p>
                      )}
                      {!reschedule.loadingSlots &&
                        reschedule.slots.length === 0 &&
                        reschedule.date && (
                          <p className="font-sans text-sm" style={MUTED}>
                            Aucun créneau disponible ce jour.
                          </p>
                        )}
                      {reschedule.slots.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {reschedule.slots.map((slot) => (
                            <button
                              key={slot.startISO}
                              className="font-sans text-xs px-3 py-1.5 rounded-sm transition-opacity hover:opacity-80 disabled:opacity-40"
                              style={{
                                background: "var(--card)",
                                border: "1px solid var(--border)",
                                color: "var(--foreground)",
                              }}
                              disabled={isPending}
                              onClick={() => confirmReschedule(slot.startISO)}
                            >
                              {slot.start}
                            </button>
                          ))}
                        </div>
                      )}
                      <button
                        className="font-sans text-xs transition-opacity hover:opacity-70"
                        style={{
                          color: "var(--gold)",
                          borderBottom: "1px solid var(--gold)",
                          paddingBottom: "1px",
                        }}
                        onClick={() => setReschedule(null)}
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Fidélité */}
      {tab === "fidelite" && (
        <div>
          {rewards.length === 0 ? (
            <p className="font-sans text-sm text-center py-10" style={MUTED}>
              Aucune récompense configurée pour le moment.
            </p>
          ) : (
            <>
              <StampCard
                stampsEarned={loyaltyCard?.stamp_count ?? 0}
                stampsRequired={rewards[0].stamps_required}
                rewardDescription={rewards[0].reward_description}
              />
              {rewards.length > 1 && (
                <div className="mt-6 space-y-2">
                  <p
                    className="font-sans text-xs tracking-widest uppercase mb-3"
                    style={MUTED}
                  >
                    Toutes les récompenses
                  </p>
                  {rewards.map((r: any) => (
                    <div
                      key={r.id}
                      className="px-4 py-3 flex justify-between items-center"
                      style={CARD}
                    >
                      <span
                        className="font-sans text-sm"
                        style={{ color: "var(--foreground)" }}
                      >
                        {r.reward_description}
                      </span>
                      <span className="font-sans text-xs ml-4" style={MUTED}>
                        {r.stamps_required} tampons
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p className="font-sans text-sm mt-5" style={MUTED}>
                Total de visites :{" "}
                <span style={{ color: "var(--foreground)", fontWeight: 500 }}>
                  {loyaltyCard?.total_visits ?? 0}
                </span>
              </p>
            </>
          )}
        </div>
      )}

      {/* Mon compte */}
      {tab === "compte" && (
        <div className="max-w-sm space-y-6">
          <div>
            <p
              className="font-sans text-xs tracking-widest uppercase mb-1"
              style={MUTED}
            >
              Nom
            </p>
            <p
              className="font-sans font-medium text-sm"
              style={{ color: "var(--foreground)" }}
            >
              {user.full_name ?? "—"}
            </p>
          </div>
          <div>
            <p
              className="font-sans text-xs tracking-widest uppercase mb-1"
              style={MUTED}
            >
              Email
            </p>
            <p
              className="font-sans font-medium text-sm"
              style={{ color: "var(--foreground)" }}
            >
              {user.email}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label
              htmlFor="phone"
              className="font-sans text-xs tracking-widest uppercase"
              style={MUTED}
            >
              Téléphone
            </Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+33 6 12 34 56 78"
              className="rounded-sm font-sans text-sm"
            />
          </div>
          <div className="flex items-start gap-3">
            <input
              id="sms"
              type="checkbox"
              checked={smsOptIn}
              onChange={(e) => setSmsOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded-sm"
              style={{ accentColor: "var(--gold)" }}
            />
            <Label
              htmlFor="sms"
              className="font-sans text-sm cursor-pointer leading-snug"
              style={{ color: "var(--foreground)" }}
            >
              Recevoir des rappels par SMS la veille du rendez-vous
            </Label>
          </div>
          <button
            onClick={saveProfile}
            disabled={isPending}
            className="font-sans text-sm tracking-widest uppercase px-6 py-2.5 rounded-sm transition-opacity hover:opacity-90 disabled:opacity-40"
            style={{ background: "var(--gold)", color: "var(--charcoal)" }}
          >
            {isPending ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      )}
    </div>
  );
}

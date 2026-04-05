"use client";

import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  cancelBooking,
  completeBooking,
  triggerNoShow,
} from "@/actions/booking";
import { STATUS_LABELS, clientName } from "./utils";
import type { Booking } from "./types";

interface Props {
  booking: Booking;
  onClose: () => void;
  onAction: (action: () => Promise<any>, msg: string) => void;
  isPending: boolean;
  /** Show the barber name row (admin view) */
  showBarber?: boolean;
}

export default function BookingModal({
  booking,
  onClose,
  onAction,
  isPending,
  showBarber = false,
}: Props) {
  const rows = [
    { label: "Client", value: clientName(booking) },
    { label: "Prestation", value: booking.services?.name ?? "—" },
    {
      label: "Horaire",
      value: `${format(new Date(booking.start_at), "HH:mm")} – ${format(new Date(booking.end_at), "HH:mm")} · ${format(new Date(booking.start_at), "d MMMM", { locale: fr })}`,
    },
    ...(showBarber
      ? [
          {
            label: "Coiffeur",
            value: (booking.barbers as any)?.users?.full_name ?? "—",
          },
        ]
      : []),
    ...(booking.services?.price_cents != null
      ? [
          {
            label: "Prix",
            value: `${(booking.services.price_cents / 100).toFixed(2)} €`,
          },
        ]
      : []),
    { label: "Statut", value: STATUS_LABELS[booking.status] ?? booking.status },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "oklch(0.165 0.005 85 / 0.5)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm"
        style={{
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: "2px",
          padding: "1.5rem",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 mb-1">
          <div>
            <p
              className="font-serif font-light text-xl"
              style={{ color: "var(--foreground)" }}
            >
              {clientName(booking)}
            </p>
            <p
              className="font-sans text-xs mt-0.5"
              style={{ color: "var(--muted-foreground)" }}
            >
              {booking.users?.email ?? booking.guest_email ?? ""}
            </p>
          </div>
          <button
            onClick={onClose}
            className="transition-opacity hover:opacity-60"
            style={{
              color: "var(--muted-foreground)",
              fontSize: "1.25rem",
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>

        <div className="gold-rule mb-4" />

        {/* Details table */}
        <dl
          className="rounded-sm overflow-hidden mb-4"
          style={{ border: "1px solid var(--border)" }}
        >
          {rows.map(({ label, value }, i) => (
            <div
              key={label}
              className="flex justify-between items-center px-4 py-2.5"
              style={{
                background: "var(--card)",
                borderBottom:
                  i < rows.length - 1 ? "1px solid var(--border)" : "none",
              }}
            >
              <dt
                className="font-sans text-xs tracking-widest uppercase"
                style={{ color: "var(--muted-foreground)" }}
              >
                {label}
              </dt>
              <dd
                className="font-sans font-medium text-sm"
                style={{ color: "var(--foreground)" }}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {/* Actions */}
        {booking.status === "confirmed" && (
          <div className="flex flex-wrap gap-2">
            <button
              disabled={isPending}
              onClick={() =>
                onAction(
                  () => completeBooking(booking.id),
                  "Rendez-vous terminé",
                )
              }
              className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80 disabled:opacity-40"
              style={{
                padding: "0.5rem 0.875rem",
                border: "1px solid oklch(0.42 0.1 150)",
                borderRadius: "2px",
                background: "oklch(0.95 0.04 150)",
                color: "oklch(0.42 0.1 150)",
              }}
            >
              Terminé
            </button>
            <button
              disabled={isPending}
              onClick={() =>
                onAction(() => triggerNoShow(booking.id), "No-show enregistré")
              }
              className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80 disabled:opacity-40"
              style={{
                padding: "0.5rem 0.875rem",
                border: "1px solid oklch(0.55 0.09 78)",
                borderRadius: "2px",
                background: "oklch(0.96 0.03 78)",
                color: "oklch(0.55 0.09 78)",
              }}
            >
              No-show
            </button>
            <button
              disabled={isPending}
              onClick={() =>
                onAction(() => cancelBooking(booking.id), "Rendez-vous annulé")
              }
              className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80 disabled:opacity-40"
              style={{
                padding: "0.5rem 0.875rem",
                border: "1px solid oklch(0.577 0.245 27.325)",
                borderRadius: "2px",
                background: "oklch(0.95 0.04 25)",
                color: "oklch(0.577 0.245 27.325)",
              }}
            >
              Annuler
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

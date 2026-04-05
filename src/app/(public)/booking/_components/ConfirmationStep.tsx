import type { BookingState } from "@/components/BookingTunnel";
import Link from "next/link";

export default function ConfirmationStep({ state }: { state: BookingState }) {
  return (
    <div className="text-center py-4">
      {/* Gold check mark */}
      <div
        className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-6"
        style={{
          background: "var(--gold-light)",
          border: "2px solid var(--gold)",
        }}
      >
        <svg
          className="w-7 h-7"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          style={{ color: "var(--gold)" }}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M5 13l4 4L19 7"
          />
        </svg>
      </div>

      <h2
        className="font-serif font-light text-3xl mb-1"
        style={{ color: "var(--foreground)" }}
      >
        Réservation confirmée
      </h2>
      <div className="gold-rule mx-auto mb-4" />
      <p
        className="font-sans text-sm mb-8"
        style={{ color: "var(--muted-foreground)" }}
      >
        Un email de confirmation vous a été envoyé.
      </p>

      {/* Summary */}
      <div
        className="rounded-sm text-left mb-8 overflow-hidden"
        style={{ border: "1px solid var(--border)" }}
      >
        {[
          { label: "Coiffeur", value: state.barberName },
          { label: "Prestation", value: state.serviceName },
          { label: "Créneau", value: state.slotDisplay },
        ].map(({ label, value }, i, arr) => (
          <div
            key={label}
            className="flex justify-between items-center px-5 py-3.5"
            style={{
              background: "var(--card)",
              borderBottom:
                i < arr.length - 1 ? "1px solid var(--border)" : "none",
            }}
          >
            <span
              className="font-sans text-xs tracking-widest uppercase"
              style={{ color: "var(--muted-foreground)" }}
            >
              {label}
            </span>
            <span
              className="font-sans font-medium text-sm"
              style={{ color: "var(--foreground)" }}
            >
              {value}
            </span>
          </div>
        ))}
      </div>

      <Link
        href="/account?tab=reservations"
        className="block w-full py-3 rounded-sm font-sans text-sm tracking-widest uppercase transition-opacity hover:opacity-90"
        style={{
          background: "var(--primary)",
          color: "var(--primary-foreground)",
        }}
      >
        Voir mes réservations
      </Link>
    </div>
  );
}

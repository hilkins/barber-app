"use client";

import { useState } from "react";
import { createBooking } from "@/actions/booking";
import type { BookingState } from "@/components/BookingTunnel";

interface Props {
  state: BookingState;
  onComplete: (bookingId: string, checkoutId: string) => void;
}

export default function PaymentStep({ state, onComplete }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function handleConfirm() {
    if (!state.salonId || !state.barberId || !state.serviceId || !state.startAt)
      return;
    setConfirming(true);
    setError(null);
    const result = await createBooking({
      salonId: state.salonId,
      barberId: state.barberId,
      serviceId: state.serviceId,
      startAt: state.startAt,
      guestEmail: state.guestEmail,
    });
    if (result.error) {
      setError(result.error);
      setConfirming(false);
      return;
    }
    if (result.booking) {
      onComplete(result.booking.id, result.booking.sumup_checkout_id ?? "");
    }
  }

  return (
    <div>
      <h2
        className="font-serif font-light text-2xl mb-1"
        style={{ color: "var(--foreground)" }}
      >
        Empreinte carte
      </h2>
      <div className="gold-rule mb-6" />
      <p
        className="font-sans text-sm mb-6"
        style={{ color: "var(--muted-foreground)" }}
      >
        Une empreinte bancaire sécurisée est requise pour confirmer votre
        réservation. Aucun débit ne sera effectué.
      </p>
      <div
        id="sumup-card"
        className="min-h-32 rounded-sm p-6 flex items-center justify-center font-sans text-sm"
        style={{
          background: "var(--muted)",
          border: "1px solid var(--border)",
          color: "var(--muted-foreground)",
        }}
      >
        Widget SumUp (intégration en production via SUMUP_API_KEY)
      </div>
      <p
        className="font-sans text-xs mt-3 mb-6 text-center"
        style={{ color: "var(--muted-foreground)" }}
      >
        Votre carte ne sera débitée qu&apos;en cas de no-show
      </p>
      {error && (
        <p
          className="font-sans text-sm mb-4 text-center"
          style={{ color: "var(--destructive)" }}
        >
          {error}
        </p>
      )}
      <button
        onClick={handleConfirm}
        disabled={confirming}
        className="w-full py-3.5 rounded-sm font-sans text-sm tracking-widest uppercase transition-opacity hover:opacity-90 disabled:opacity-40"
        style={{ background: "var(--gold)", color: "var(--charcoal)" }}
      >
        {confirming ? "Confirmation…" : "Confirmer la réservation"}
      </button>
    </div>
  );
}

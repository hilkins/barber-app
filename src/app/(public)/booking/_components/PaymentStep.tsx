"use client";

import { useState, useEffect } from "react";
import { createBooking } from "@/actions/booking";
import type { BookingState } from "@/components/BookingTunnel";

interface Props {
  state: BookingState;
  onComplete: (bookingId: string, checkoutId: string) => void;
}

export default function PaymentStep({ state, onComplete }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initBooking = async () => {
      if (
        !state.salonId ||
        !state.barberId ||
        !state.serviceId ||
        !state.startAt
      )
        return;
      const result = await createBooking({
        salonId: state.salonId,
        barberId: state.barberId,
        serviceId: state.serviceId,
        startAt: state.startAt,
        guestEmail: state.guestEmail,
      });
      if (result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }
      if (result.booking) {
        const { id, sumup_checkout_id } = result.booking;
        onComplete(id, sumup_checkout_id ?? "");
      }
      setLoading(false);
    };
    initBooking();
  }, []);

  if (loading) {
    return (
      <div className="py-12 text-center">
        <p
          className="font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          Préparation du paiement…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8 text-center">
        <p
          className="font-sans text-sm mb-3"
          style={{ color: "var(--destructive)" }}
        >
          {error}
        </p>
        <p
          className="font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          Veuillez réessayer ou choisir un autre créneau.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2
        className="font-serif font-light text-2xl mb-1"
        style={{ color: "var(--charcoal)" }}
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
        className="font-sans text-xs mt-3 text-center"
        style={{ color: "var(--muted-foreground)" }}
      >
        Votre carte ne sera débitée qu&apos;en cas de no-show
      </p>
    </div>
  );
}

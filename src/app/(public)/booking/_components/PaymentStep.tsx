"use client";

import { useState, useEffect, useRef } from "react";
import { createBooking, confirmBookingAfterPayment } from "@/actions/booking";
import type { BookingState } from "@/components/BookingTunnel";

declare global {
  interface Window {
    SumUpCard: {
      mount: (options: {
        id: string;
        checkoutId: string;
        onResponse: (type: string, body: unknown) => void;
      }) => void;
    };
  }
}

interface Props {
  state: BookingState;
  onComplete: (bookingId: string, checkoutId: string) => void;
}

type Phase = "creating" | "widget" | "processing" | "error";

export default function PaymentStep({ state, onComplete }: Props) {
  const [phase, setPhase] = useState<Phase>("creating");
  const [error, setError] = useState<string | null>(null);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const widgetMounted = useRef(false);
  const bookingCreated = useRef(false);

  // Auto-create booking on mount
  useEffect(() => {
    if (bookingCreated.current) return;
    if (!state.salonId || !state.barberId || !state.serviceId || !state.startAt)
      return;
    bookingCreated.current = true;

    createBooking({
      salonId: state.salonId,
      barberId: state.barberId,
      serviceId: state.serviceId,
      startAt: state.startAt,
      guestEmail: state.guestEmail,
    }).then((result) => {
      if (result.error) {
        setError(result.error);
        setPhase("error");
        return;
      }
      setBookingId(result.booking!.id);
      setCheckoutId(result.booking!.sumup_checkout_id ?? null);
      setPhase("widget");
    });
  }, [state]);

  // Mount SumUp widget once we have a checkoutId
  useEffect(() => {
    if (phase !== "widget" || !checkoutId || widgetMounted.current) return;

    function mountWidget() {
      widgetMounted.current = true;
      window.SumUpCard.mount({
        id: "sumup-card",
        checkoutId: checkoutId!,
        onResponse: async (type) => {
          if (type === "success") {
            setPhase("processing");
            await confirmBookingAfterPayment(bookingId!);
            onComplete(bookingId!, checkoutId!);
          } else if (type === "error" || type === "fail") {
            setError("Paiement échoué. Veuillez réessayer.");
            setPhase("error");
          }
        },
      });
    }

    if (window.SumUpCard) {
      mountWidget();
    } else {
      const script = document.createElement("script");
      script.src = "https://gateway.sumup.com/gateway/ecom/card/v2/sdk.js";
      script.async = true;
      script.onload = mountWidget;
      document.body.appendChild(script);
    }
  }, [phase, checkoutId, bookingId, onComplete]);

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

      {phase === "creating" && (
        <p
          className="font-sans text-sm py-8 text-center"
          style={{ color: "var(--muted-foreground)" }}
        >
          Préparation…
        </p>
      )}

      {phase === "processing" && (
        <p
          className="font-sans text-sm py-8 text-center"
          style={{ color: "var(--muted-foreground)" }}
        >
          Confirmation en cours…
        </p>
      )}

      <div
        id="sumup-card"
        className="mb-4"
        style={{ display: phase === "widget" ? "block" : "none" }}
      />

      <p
        className="font-sans text-xs mt-3 mb-2 text-center"
        style={{ color: "var(--muted-foreground)" }}
      >
        Votre carte ne sera débitée qu&apos;en cas de no-show
      </p>

      {phase === "error" && error && (
        <p
          className="font-sans text-sm mt-4 text-center"
          style={{ color: "var(--destructive)" }}
        >
          {error}
        </p>
      )}
    </div>
  );
}

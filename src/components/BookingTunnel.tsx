"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import SelectionStep from "@/app/(public)/booking/_components/SelectionStep";
import AuthStep from "@/app/(public)/booking/_components/AuthStep";
import PaymentStep from "@/app/(public)/booking/_components/PaymentStep";
import ConfirmationStep from "@/app/(public)/booking/_components/ConfirmationStep";

export interface BookingState {
  salonId: string;
  barberId?: string;
  barberName?: string;
  serviceId?: string;
  serviceName?: string;
  serviceDurationMin?: number;
  servicePriceCents?: number;
  startAt?: string;
  slotDisplay?: string;
  guestEmail?: string;
  bookingId?: string;
  sumupCheckoutId?: string;
}

interface Props {
  salonId: string;
}

const STEP_LABELS = ["Sélection", "Identification", "Paiement"];

export default function BookingTunnel({ salonId }: Props) {
  const [step, setStep] = useState(1);
  const [state, setState] = useState<BookingState>({ salonId });

  const update = (patch: Partial<BookingState>) =>
    setState((s) => ({ ...s, ...patch }));
  const next = () => setStep((s) => s + 1);

  const progressStep = state.bookingId ? STEP_LABELS.length + 1 : step;

  return (
    <div
      className="rounded-sm p-8"
      style={{ background: "var(--card)", border: "1px solid var(--border)" }}
    >
      {/* Progress */}
      <div className="mb-8">
        <div className="flex gap-1.5 mb-2">
          {STEP_LABELS.map((_, i) => (
            <div
              key={i}
              className="h-0.5 flex-1 rounded-full transition-colors"
              style={{
                background:
                  i < progressStep - 1 || state.bookingId
                    ? "var(--gold)"
                    : "var(--border)",
              }}
            />
          ))}
        </div>
        {!state.bookingId && (
          <p
            className="font-sans text-xs tracking-widest uppercase"
            style={{ color: "var(--muted-foreground)" }}
          >
            {STEP_LABELS[step - 1]}
          </p>
        )}
      </div>

      {/* Steps */}
      {!state.bookingId && step === 1 && (
        <SelectionStep
          salonId={salonId}
          onSelect={async (sel) => {
            update(sel);
            // Skip auth step if user is already logged in
            const supabase = createBrowserClient(
              process.env.NEXT_PUBLIC_SUPABASE_URL!,
              process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            );
            const {
              data: { session },
            } = await supabase.auth.getSession();
            setStep(session ? 3 : 2);
          }}
        />
      )}
      {!state.bookingId && step === 2 && (
        <AuthStep
          onContinue={(email) => {
            update({ guestEmail: email });
            next();
          }}
        />
      )}
      {!state.bookingId && step === 3 && (
        <PaymentStep
          state={state}
          onComplete={(bookingId, checkoutId) =>
            update({ bookingId, sumupCheckoutId: checkoutId })
          }
        />
      )}
      {state.bookingId && <ConfirmationStep state={state} />}
    </div>
  );
}

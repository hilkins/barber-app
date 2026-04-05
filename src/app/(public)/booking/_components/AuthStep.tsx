"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@supabase/supabase-js";

const BTN_PRIMARY: React.CSSProperties = {
  background: "var(--gold)",
  color: "var(--charcoal)",
};
const BTN_OUTLINE: React.CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
};
const MUTED: React.CSSProperties = { color: "var(--muted-foreground)" };

export default function AuthStep({
  onContinue,
}: {
  onContinue: (guestEmail?: string) => void;
}) {
  const [guestEmail, setGuestEmail] = useState("");
  const [showGuest, setShowGuest] = useState(false);

  const signInWithGoogle = async () => {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback?next=/booking`,
      },
    });
  };

  if (showGuest) {
    return (
      <div>
        <h2
          className="font-serif font-light text-2xl mb-1"
          style={{ color: "var(--foreground)" }}
        >
          Votre adresse email
        </h2>
        <div className="gold-rule mb-6" />
        <div className="space-y-4">
          <div>
            <Label
              htmlFor="email"
              className="font-sans text-xs tracking-widest uppercase mb-1.5 block"
              style={MUTED}
            >
              Email
            </Label>
            <Input
              id="email"
              type="email"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              placeholder="votre@email.fr"
              className="rounded-sm font-sans text-sm"
            />
          </div>
          <button
            className="w-full py-3 rounded-sm font-sans text-sm tracking-widest uppercase transition-opacity hover:opacity-90 disabled:opacity-40"
            style={BTN_PRIMARY}
            onClick={() => onContinue(guestEmail)}
            disabled={!guestEmail.includes("@")}
          >
            Continuer sans compte
          </button>
          <button
            className="w-full py-2 font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-70"
            style={{
              color: "var(--gold)",
              borderBottom: "1px solid var(--gold)",
              paddingBottom: "1px",
              display: "inline",
            }}
            onClick={() => setShowGuest(false)}
          >
            ← Retour
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2
        className="font-serif font-light text-2xl mb-1"
        style={{ color: "var(--foreground)" }}
      >
        Identification
      </h2>
      <div className="gold-rule mb-6" />
      <p className="font-sans text-sm mb-6" style={MUTED}>
        Connectez-vous pour cumuler des tampons fidélité.
      </p>
      <div className="space-y-3">
        <button
          className="w-full py-3 rounded-sm font-sans text-sm tracking-widest uppercase transition-opacity hover:opacity-90"
          style={BTN_PRIMARY}
          onClick={signInWithGoogle}
        >
          Continuer avec Google
        </button>
        <button
          className="w-full py-3 rounded-sm font-sans text-sm tracking-widest uppercase transition-opacity hover:opacity-90"
          style={BTN_OUTLINE}
          onClick={() => setShowGuest(true)}
        >
          Continuer sans compte
        </button>
      </div>
    </div>
  );
}

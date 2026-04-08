"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

const INPUT_STYLE: React.CSSProperties = {
  width: "100%",
  padding: "0.625rem 0.875rem",
  fontFamily: "var(--font-jost, sans-serif)",
  fontSize: "0.875rem",
  background: "var(--background)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
  color: "var(--foreground)",
  outline: "none",
};

function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );

  async function loginWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
  }

  async function loginWithEmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? "Email ou mot de passe incorrect"
          : error.message,
      );
      setLoading(false);
    } else {
      let destination = next;
      if (next === "/") {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const { data: profile } = await supabase
            .from("users")
            .select("roles")
            .eq("id", user.id)
            .single();
          const isStaff = profile?.roles?.some((r: string) =>
            ["owner", "barber"].includes(r),
          );
          if (isStaff) destination = "/admin";
        }
      }
      window.location.href = destination;
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "var(--background)" }}
    >
      <div
        className="w-full max-w-sm"
        style={{
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: "2px",
          padding: "2.5rem",
        }}
      >
        {/* Logo */}
        <div className="text-center mb-8">
          <p
            className="font-serif font-light italic text-3xl tracking-wide mb-1"
            style={{ color: "var(--foreground)" }}
          >
            Quincy&apos;s
          </p>
          <div className="gold-rule mx-auto mb-4" />
          <p
            className="font-sans text-sm"
            style={{ color: "var(--muted-foreground)" }}
          >
            Accédez à votre espace
          </p>
        </div>

        {/* Google */}
        <button
          type="button"
          onClick={loginWithGoogle}
          className="w-full flex items-center justify-center gap-2.5 font-sans text-sm tracking-wide transition-opacity hover:opacity-80"
          style={{
            padding: "0.625rem 1rem",
            border: "1px solid var(--border)",
            borderRadius: "2px",
            background: "var(--card)",
            color: "var(--foreground)",
          }}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4 shrink-0"
            aria-hidden="true"
          >
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Continuer avec Google
        </button>

        {/* Divider */}
        <div className="flex items-center gap-3 my-5">
          <div
            className="flex-1"
            style={{ height: "1px", background: "var(--border)" }}
          />
          <span
            className="font-sans text-xs tracking-widest uppercase"
            style={{ color: "var(--muted-foreground)" }}
          >
            ou
          </span>
          <div
            className="flex-1"
            style={{ height: "1px", background: "var(--border)" }}
          />
        </div>

        {/* Email form */}
        <form onSubmit={loginWithEmail} className="space-y-3">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            style={INPUT_STYLE}
          />
          <input
            type="password"
            placeholder="Mot de passe"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            style={INPUT_STYLE}
          />
          {error && (
            <p
              className="font-sans text-sm"
              style={{ color: "var(--destructive)" }}
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full font-sans text-sm font-medium tracking-widest uppercase transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              padding: "0.75rem 1rem",
              background: "var(--primary)",
              color: "var(--primary-foreground)",
              borderRadius: "2px",
              border: "none",
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Connexion…" : "Se connecter"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <a
            href="/"
            className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80"
            style={{ color: "var(--muted-foreground)" }}
          >
            ← Retour au site
          </a>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

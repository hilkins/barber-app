import Link from "next/link";

export default function AuthError() {
  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: "var(--background)" }}
    >
      <div className="text-center">
        <p
          className="font-serif font-light italic text-3xl tracking-wide mb-1"
          style={{ color: "var(--foreground)" }}
        >
          Quincy&apos;s
        </p>
        <div className="gold-rule mx-auto mb-6" />
        <h1
          className="font-sans text-lg font-medium mb-2"
          style={{ color: "var(--foreground)" }}
        >
          Erreur de connexion
        </h1>
        <p
          className="font-sans text-sm mb-6"
          style={{ color: "var(--muted-foreground)" }}
        >
          La connexion a échoué. Veuillez réessayer.
        </p>
        <Link
          href="/booking"
          className="font-sans text-sm tracking-wide transition-opacity hover:opacity-80"
          style={{ color: "var(--gold)" }}
        >
          Retour à la réservation
        </Link>
      </div>
    </div>
  );
}

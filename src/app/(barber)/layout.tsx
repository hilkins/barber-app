import { requireRole } from "@/lib/auth/session";
import Link from "next/link";

export default async function BarberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("barber");
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <nav
        className="px-6 py-4 flex items-center gap-6"
        style={{
          background: "var(--charcoal)",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <Link
          href="/"
          className="font-serif font-light italic text-lg mr-4"
          style={{ color: "var(--gold)" }}
        >
          Quincy's
        </Link>
        <Link
          href="/dashboard"
          className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-100"
          style={{ color: "rgba(255,255,255,0.65)" }}
        >
          Agenda
        </Link>
      </nav>
      <main className="p-6">{children}</main>
    </div>
  );
}

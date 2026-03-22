import { requireRole } from "@/lib/auth/session";
import Link from "next/link";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("owner");
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <nav
        className="px-6 py-4 flex items-center justify-between"
        style={{
          background: "var(--charcoal)",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <Link
          href="/admin"
          className="font-serif font-light italic text-xl tracking-wide"
          style={{ color: "var(--gold)" }}
        >
          Quincy's — Admin
        </Link>
        <Link
          href="/"
          className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80"
          style={{ color: "rgba(255,255,255,0.5)" }}
        >
          ← Retour au site
        </Link>
      </nav>
      <main className="p-6 max-w-7xl mx-auto">{children}</main>
    </div>
  );
}

import { requireAuth } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { AdminNavTabs } from "@/components/admin/AdminNavTabs";
import { LogoutButton } from "@/components/LogoutButton";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();
  const isOwner = user.roles.includes("owner");
  const isBarber = user.roles.includes("barber");
  if (!isOwner && !isBarber) redirect("/");

  const tabs = [
    ...(isBarber ? [{ id: "agenda", label: "Agenda" }] : []),
    ...(isOwner
      ? [
          { id: "planning", label: "Planning" },
          { id: "coiffeurs", label: "Coiffeurs" },
          { id: "prestations", label: "Prestations" },
          { id: "fidelite", label: "Fidélité" },
          { id: "stats", label: "Statistiques" },
          { id: "parametres", label: "Paramètres" },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <header
        style={{
          background: "var(--charcoal)",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center gap-6">
          {/* Logo */}
          <Link
            href="/admin"
            className="font-serif font-light italic text-xl tracking-wide shrink-0 mr-2"
            style={{ color: "var(--gold)" }}
          >
            Quincy's
          </Link>

          {/* Tab nav */}
          <nav className="flex items-center gap-6 flex-1 overflow-x-hidden">
            <Suspense>
              <AdminNavTabs tabs={tabs} />
            </Suspense>
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-5 shrink-0">
            <div
              style={{
                width: "1px",
                height: "1rem",
                background: "rgba(255,255,255,0.15)",
              }}
            />
            <Link
              href="/"
              className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80"
              style={{ color: "rgba(255,255,255,0.45)" }}
            >
              ← Site
            </Link>
            <LogoutButton
              className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80"
              style={{ color: "rgba(255,255,255,0.45)" }}
            />
          </div>
        </div>
      </header>
      <main className="p-6 max-w-7xl mx-auto">{children}</main>
    </div>
  );
}

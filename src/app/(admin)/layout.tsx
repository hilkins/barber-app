import { requireAuth } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { AdminNavTabs } from "@/components/admin/AdminNavTabs";
import { AdminMobileMenu } from "@/components/admin/AdminMobileMenu";
import { LogoutButton } from "@/components/LogoutButton";
import { DarkModeToggle } from "@/components/admin/DarkModeToggle";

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
    { id: "planning", label: "Planning" },
    ...(isOwner
      ? [
          { id: "stats", label: "Statistiques" },
          { id: "clients", label: "Clients" },
          { id: "configuration", label: "Configuration" },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <header
        className="relative"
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

          {/* Tab nav — hidden on mobile */}
          <nav className="hidden sm:flex items-center gap-6 flex-1 overflow-x-hidden">
            <Suspense>
              <AdminNavTabs tabs={tabs} />
            </Suspense>
          </nav>

          {/* Actions — hidden on mobile */}
          <div className="hidden sm:flex items-center gap-5 shrink-0">
            <DarkModeToggle />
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

          {/* Mobile: DarkModeToggle + Hamburger */}
          <div className="flex items-center gap-3 sm:hidden ml-auto">
            <DarkModeToggle />
            <Suspense>
              <AdminMobileMenu tabs={tabs} />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="p-6 max-w-7xl mx-auto">{children}</main>
    </div>
  );
}

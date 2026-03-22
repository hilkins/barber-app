import { requireRole } from "@/lib/auth/session";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";

export default async function BarberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("barber");
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <SiteHeader>
        <Link
          href="/dashboard"
          className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-100"
          style={{ color: "rgba(255,255,255,0.65)" }}
        >
          Agenda
        </Link>
        <Link
          href="/availability"
          className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80"
          style={{ color: "rgba(255,255,255,0.5)" }}
        >
          Disponibilités
        </Link>
      </SiteHeader>
      <main className="p-6">{children}</main>
    </div>
  );
}

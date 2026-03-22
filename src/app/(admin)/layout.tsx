import { requireRole } from "@/lib/auth/session";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRole("owner");
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <SiteHeader logoHref="/admin" logoText="Quincy's — Admin">
        <Link
          href="/"
          className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80"
          style={{ color: "rgba(255,255,255,0.5)" }}
        >
          ← Retour au site
        </Link>
      </SiteHeader>
      <main className="p-6 max-w-7xl mx-auto">{children}</main>
    </div>
  );
}

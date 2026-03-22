import { requireAuth } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { ProfileMenu } from "@/components/ProfileMenu";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();
  if (!user.roles.includes("owner") && !user.roles.includes("barber")) {
    redirect("/");
  }
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <SiteHeader logoSize="text-2xl" maxWidth="max-w-7xl">
        <Link
          href="/barbers"
          className="text-sm tracking-wide transition-opacity hover:opacity-80"
          style={{ color: "rgba(255,255,255,0.65)" }}
        >
          Nos coiffeurs
        </Link>
        <Link
          href="/booking"
          className="text-sm font-medium px-4 py-2 rounded-sm tracking-wide transition-opacity hover:opacity-90"
          style={{ background: "var(--gold)", color: "var(--charcoal)" }}
        >
          Réserver
        </Link>
        <ProfileMenu theme="dark" />
      </SiteHeader>
      <main className="p-6 max-w-7xl mx-auto">{children}</main>
    </div>
  );
}

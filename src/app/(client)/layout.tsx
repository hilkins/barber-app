import Link from "next/link";
import { requireAuth } from "@/lib/auth/session";
import { ProfileMenu } from "@/components/ProfileMenu";
import SiteHeader from "@/components/SiteHeader";

export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <SiteHeader logoSize="text-2xl" maxWidth="max-w-5xl">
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
        <ProfileMenu
          dashboardHref={
            user.roles.includes("owner")
              ? "/admin"
              : user.roles.includes("barber")
                ? "/dashboard"
                : undefined
          }
          theme="dark"
        />
      </SiteHeader>
      <main className="max-w-3xl mx-auto px-6 py-10">{children}</main>
    </div>
  );
}

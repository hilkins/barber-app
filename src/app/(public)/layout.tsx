import Link from "next/link";
import { getUser } from "@/lib/auth/session";
import { ProfileMenu } from "@/components/ProfileMenu";
import SiteHeader from "@/components/SiteHeader";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();

  return (
    <div>
      <SiteHeader logoSize="text-2xl" maxWidth="max-w-5xl">
        <Link
          href="/barbers"
          className="text-sm tracking-wide transition-colors"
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
        {user ? (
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
        ) : (
          <Link
            href="/auth/login"
            className="text-sm px-3 py-1.5 rounded-sm transition-colors"
            style={{
              color: "rgba(255,255,255,0.65)",
              border: "1px solid rgba(255,255,255,0.2)",
            }}
          >
            Connexion
          </Link>
        )}
      </SiteHeader>
      {children}
    </div>
  );
}

import Link from "next/link";
import { getUser } from "@/lib/auth/session";
import { ProfileMenu } from "@/components/ProfileMenu";
import { LogoutButton } from "@/components/LogoutButton";
import SiteHeader from "@/components/SiteHeader";
import { DarkModeToggle } from "@/components/admin/DarkModeToggle";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();
  const isStaff =
    user?.roles.includes("owner") || user?.roles.includes("barber");

  return (
    <div>
      <SiteHeader logoSize="text-2xl" maxWidth="max-w-5xl">
        {isStaff ? (
          // Staff nav: just dashboard link + logout
          <>
            <Link
              href="/admin"
              className="font-sans text-sm tracking-wide transition-opacity hover:opacity-80"
              style={{ color: "rgba(255,255,255,0.65)" }}
            >
              Tableau de bord
            </Link>
            <LogoutButton
              className="font-sans text-sm tracking-wide transition-opacity hover:opacity-80"
              style={{ color: "rgba(255,255,255,0.45)" }}
            />
            <DarkModeToggle />
          </>
        ) : (
          // Client/visitor nav
          <>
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
            {user ? (
              <ProfileMenu theme="dark" />
            ) : (
              <Link
                href="/auth/login"
                className="text-sm px-3 py-1.5 rounded-sm transition-opacity hover:opacity-80"
                style={{
                  color: "rgba(255,255,255,0.65)",
                  border: "1px solid rgba(255,255,255,0.2)",
                }}
              >
                Connexion
              </Link>
            )}
            <DarkModeToggle />
          </>
        )}
      </SiteHeader>
      {children}
    </div>
  );
}

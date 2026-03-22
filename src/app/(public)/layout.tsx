import Link from "next/link";
import { getUser } from "@/lib/auth/session";
import { ProfileMenu } from "@/components/ProfileMenu";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();

  return (
    <div>
      <header style={{ background: "var(--charcoal)" }}>
        <div className="max-w-5xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link
            href="/"
            className="font-serif text-2xl font-light italic tracking-wide"
            style={{ color: "var(--gold)" }}
          >
            Quincy's
          </Link>
          <nav className="flex items-center gap-5">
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
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}

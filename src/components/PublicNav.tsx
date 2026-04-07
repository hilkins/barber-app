"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { DarkModeToggle } from "@/components/admin/DarkModeToggle";
import { LogoutButton } from "@/components/LogoutButton";
import { ProfileMenu } from "@/components/ProfileMenu";

interface Props {
  isLoggedIn: boolean;
  isStaff: boolean;
}

export default function PublicNav({ isLoggedIn, isStaff }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const close = () => setOpen(false);

  return (
    <>
      {/* Desktop nav — hidden on mobile */}
      <nav className="hidden sm:flex items-center gap-5">
        {isStaff ? (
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
          </>
        ) : (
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
            {isLoggedIn ? (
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
          </>
        )}
        <DarkModeToggle />
      </nav>

      {/* Mobile: DarkModeToggle + Hamburger */}
      <div className="flex items-center gap-3 sm:hidden">
        <DarkModeToggle />
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={open}
          className="p-1 transition-opacity hover:opacity-80"
          style={{ color: "rgba(255,255,255,0.65)" }}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile dropdown */}
      {open && (
        <div
          className="sm:hidden absolute left-0 right-0 z-50 flex flex-col"
          style={{
            top: "100%",
            background: "var(--charcoal)",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {isStaff ? (
            <>
              <Link
                href="/admin"
                onClick={close}
                className="px-6 py-4 font-sans text-sm tracking-wide transition-opacity hover:opacity-80"
                style={{
                  color: "rgba(255,255,255,0.65)",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                Tableau de bord
              </Link>
              <div
                className="px-6 py-4"
                style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
              >
                <LogoutButton
                  className="font-sans text-sm tracking-wide transition-opacity hover:opacity-80 w-full text-left"
                  style={{ color: "rgba(255,255,255,0.45)" }}
                />
              </div>
            </>
          ) : (
            <>
              <Link
                href="/barbers"
                onClick={close}
                className="px-6 py-4 font-sans text-sm tracking-wide transition-opacity hover:opacity-80"
                style={{
                  color: "rgba(255,255,255,0.65)",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                Nos coiffeurs
              </Link>
              <Link
                href="/booking"
                onClick={close}
                className="px-6 py-4 font-sans text-sm font-medium tracking-wide transition-opacity hover:opacity-80"
                style={{
                  color: "var(--gold)",
                  borderBottom: "1px solid rgba(255,255,255,0.06)",
                }}
              >
                Réserver
              </Link>
              {isLoggedIn ? (
                <>
                  <Link
                    href="/account"
                    onClick={close}
                    className="px-6 py-4 font-sans text-sm tracking-wide transition-opacity hover:opacity-80"
                    style={{
                      color: "rgba(255,255,255,0.65)",
                      borderBottom: "1px solid rgba(255,255,255,0.06)",
                    }}
                  >
                    Mon compte
                  </Link>
                  <div className="px-6 py-4">
                    <LogoutButton
                      className="font-sans text-sm tracking-wide transition-opacity hover:opacity-80 w-full text-left"
                      style={{ color: "rgba(255,255,255,0.45)" }}
                    />
                  </div>
                </>
              ) : (
                <Link
                  href="/auth/login"
                  onClick={close}
                  className="px-6 py-4 font-sans text-sm tracking-wide transition-opacity hover:opacity-80"
                  style={{ color: "rgba(255,255,255,0.65)" }}
                >
                  Connexion
                </Link>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

"use client";

import { useState, useRef, useEffect } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function ProfileMenu({
  dashboardHref,
  theme = "light",
}: {
  dashboardHref?: string;
  theme?: "light" | "dark";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleLogout() {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const iconColor =
    theme === "dark" ? "rgba(255,255,255,0.65)" : "var(--charcoal)";

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="transition-opacity hover:opacity-80"
        title="Mon compte"
        style={{ color: iconColor }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M17.982 18.725A7.488 7.488 0 0 0 12 15.75a7.488 7.488 0 0 0-5.982 2.975m11.963 0a9 9 0 1 0-11.963 0m11.963 0A8.966 8.966 0 0 1 12 21a8.966 8.966 0 0 1-5.982-2.275M15 9.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
          />
        </svg>
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-48 rounded-sm shadow-xl py-1 z-50"
          style={{
            background: "var(--card)",
            border: "1px solid var(--border)",
          }}
        >
          <Link
            href="/account"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 font-sans text-sm tracking-wide transition-colors hover:bg-muted"
            style={{ color: "var(--foreground)" }}
          >
            Mon compte
          </Link>
          {dashboardHref && (
            <Link
              href={dashboardHref}
              onClick={() => setOpen(false)}
              className="block px-4 py-2.5 font-sans text-sm tracking-wide transition-colors hover:bg-muted"
              style={{ color: "var(--foreground)" }}
            >
              Dashboard
            </Link>
          )}
          <div
            style={{
              height: "1px",
              background: "var(--border)",
              margin: "4px 0",
            }}
          />
          <button
            onClick={handleLogout}
            className="w-full text-left px-4 py-2.5 font-sans text-sm tracking-wide transition-colors hover:bg-muted"
            style={{ color: "var(--destructive)" }}
          >
            Déconnexion
          </button>
        </div>
      )}
    </div>
  );
}

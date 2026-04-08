"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { LogoutButton } from "@/components/LogoutButton";

interface Props {
  tabs: { id: string; label: string }[];
}

export function AdminMobileMenu({ tabs }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") ?? tabs[0]?.id ?? "";

  useEffect(() => {
    setOpen(false);
  }, [pathname, searchParams]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
        aria-expanded={open}
        className="sm:hidden p-1 transition-opacity hover:opacity-80"
        style={{ color: "rgba(255,255,255,0.65)" }}
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>

      {open && (
        <div
          className="sm:hidden absolute left-0 right-0 flex flex-col"
          style={{
            top: "100%",
            zIndex: 9999,
            background: "var(--charcoal)",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          {tabs.map(({ id, label }) => (
            <Link
              key={id}
              href={`/admin?tab=${id}`}
              onClick={close}
              className="px-6 py-4 font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80"
              style={{
                color: activeTab === id ? "white" : "rgba(255,255,255,0.45)",
                borderBottom: "1px solid rgba(255,255,255,0.06)",
                borderLeft:
                  activeTab === id
                    ? "2px solid var(--gold)"
                    : "2px solid transparent",
              }}
            >
              {label}
            </Link>
          ))}
          <Link
            href="/"
            onClick={close}
            className="px-6 py-4 font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80"
            style={{
              color: "rgba(255,255,255,0.45)",
              borderBottom: "1px solid rgba(255,255,255,0.06)",
            }}
          >
            ← Site
          </Link>
          <div className="px-6 py-4">
            <LogoutButton
              className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80 w-full text-left"
              style={{ color: "rgba(255,255,255,0.45)" }}
            />
          </div>
        </div>
      )}
    </>
  );
}

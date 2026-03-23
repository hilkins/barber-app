"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

interface Props {
  tabs: { id: string; label: string }[];
}

export function AdminNavTabs({ tabs }: Props) {
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") ?? tabs[0]?.id ?? "";

  return (
    <>
      {tabs.map(({ id, label }) => (
        <Link
          key={id}
          href={`/admin?tab=${id}`}
          className="font-sans text-xs tracking-widest uppercase transition-opacity"
          style={{
            color: activeTab === id ? "white" : "rgba(255,255,255,0.45)",
            borderBottom:
              activeTab === id
                ? "1.5px solid var(--gold)"
                : "1.5px solid transparent",
            paddingBottom: "2px",
          }}
        >
          {label}
        </Link>
      ))}
    </>
  );
}

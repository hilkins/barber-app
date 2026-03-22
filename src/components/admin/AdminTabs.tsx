"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import BarbersSection from "./BarbersSection";
import ServicesSection from "./ServicesSection";
import LoyaltyRewardsSection from "./LoyaltyRewardsSection";
import SettingsSection from "./SettingsSection";

const PlanningSection = dynamic(() => import("@/components/PlanningSection"), {
  ssr: false,
  loading: () => (
    <div
      className="h-[600px] flex items-center justify-center text-sm"
      style={{ color: "var(--muted-foreground)" }}
    >
      Chargement du planning…
    </div>
  ),
});

type Tab = "planning" | "coiffeurs" | "prestations" | "fidelite" | "parametres";

const TABS: { id: Tab; label: string }[] = [
  { id: "planning", label: "Planning" },
  { id: "coiffeurs", label: "Coiffeurs" },
  { id: "prestations", label: "Prestations" },
  { id: "fidelite", label: "Fidélité" },
  { id: "parametres", label: "Paramètres" },
];

interface Props {
  defaultTab: string;
  stats: { totalBookings: number; totalClients: number; activeBarbers: number };
  salonId: string;
  barbers: any[];
  nonBarberUsers: any[];
  services: any[];
  rewards: any[];
  salon: any;
}

export default function AdminTabs({
  defaultTab,
  stats,
  salonId,
  barbers,
  nonBarberUsers,
  services,
  rewards,
  salon,
}: Props) {
  const validTabs = TABS.map((t) => t.id);
  const [tab, setTab] = useState<Tab>(
    validTabs.includes(defaultTab as Tab) ? (defaultTab as Tab) : "planning",
  );
  const router = useRouter();

  function changeTab(t: Tab) {
    setTab(t);
    router.replace(`/admin?tab=${t}`, { scroll: false });
  }

  const planningBarbers = barbers.map((b: any) => ({
    id: b.id,
    name: b.users?.full_name ?? b.users?.email ?? "Coiffeur",
  }));

  return (
    <div>
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1
            className="font-serif font-light text-3xl mb-1"
            style={{ color: "var(--charcoal)" }}
          >
            Tableau de bord
          </h1>
          <div className="gold-rule" />
        </div>
        <div
          className="flex gap-6 text-sm font-sans"
          style={{ color: "var(--muted-foreground)" }}
        >
          <div className="text-right">
            <div
              className="font-sans font-medium text-xl"
              style={{ color: "var(--charcoal)" }}
            >
              {stats.totalBookings}
            </div>
            <div className="text-xs tracking-wide">réservations</div>
          </div>
          <div className="text-right">
            <div
              className="font-sans font-medium text-xl"
              style={{ color: "var(--charcoal)" }}
            >
              {stats.totalClients}
            </div>
            <div className="text-xs tracking-wide">clients</div>
          </div>
          <div className="text-right">
            <div
              className="font-sans font-medium text-xl"
              style={{ color: "var(--charcoal)" }}
            >
              {stats.activeBarbers}
            </div>
            <div className="text-xs tracking-wide">coiffeurs actifs</div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex gap-0 mb-8 overflow-x-auto"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => changeTab(id)}
            className="font-sans text-sm px-5 py-3 -mb-px transition-colors whitespace-nowrap"
            style={{
              color: tab === id ? "var(--charcoal)" : "var(--muted-foreground)",
              borderBottom:
                tab === id ? "2px solid var(--gold)" : "2px solid transparent",
              fontWeight: tab === id ? 500 : 400,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "planning" && (
        <PlanningSection barbers={planningBarbers} services={services} />
      )}
      {tab === "coiffeurs" && (
        <BarbersSection
          salonId={salonId}
          barbers={barbers}
          nonBarberUsers={nonBarberUsers}
        />
      )}
      {tab === "prestations" && (
        <ServicesSection salonId={salonId} services={services} />
      )}
      {tab === "fidelite" && (
        <LoyaltyRewardsSection salonId={salonId} rewards={rewards} />
      )}
      {tab === "parametres" && <SettingsSection salon={salon} />}
    </div>
  );
}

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
      className="h-[600px] flex items-center justify-center font-sans text-sm"
      style={{ color: "var(--muted-foreground)" }}
    >
      Chargement du planning…
    </div>
  ),
});

const BarberCalendar = dynamic(() => import("@/components/BarberCalendar"), {
  ssr: false,
  loading: () => (
    <div
      className="h-[600px] flex items-center justify-center font-sans text-sm"
      style={{ color: "var(--muted-foreground)" }}
    >
      Chargement du calendrier…
    </div>
  ),
});

type OwnerTab =
  | "planning"
  | "coiffeurs"
  | "prestations"
  | "fidelite"
  | "parametres";
type Tab = "agenda" | OwnerTab;

interface OwnerData {
  stats: { totalBookings: number; totalClients: number; activeBarbers: number };
  salonId: string;
  barbers: any[];
  nonBarberUsers: any[];
  services: any[];
  rewards: any[];
  salon: any;
}

interface Props {
  defaultTab: string;
  isOwner: boolean;
  barberId: string | null;
  barberAvailabilities: any[];
  ownerData: OwnerData | null;
}

export default function AdminTabs({
  defaultTab,
  isOwner,
  barberId,
  barberAvailabilities,
  ownerData,
}: Props) {
  const router = useRouter();

  const tabs: { id: Tab; label: string }[] = [
    ...(barberId ? [{ id: "agenda" as Tab, label: "Agenda" }] : []),
    ...(isOwner
      ? [
          { id: "planning" as Tab, label: "Planning" },
          { id: "coiffeurs" as Tab, label: "Coiffeurs" },
          { id: "prestations" as Tab, label: "Prestations" },
          { id: "fidelite" as Tab, label: "Fidélité" },
          { id: "parametres" as Tab, label: "Paramètres" },
        ]
      : []),
  ];

  const validIds = tabs.map((t) => t.id);
  const [tab, setTab] = useState<Tab>(
    validIds.includes(defaultTab as Tab)
      ? (defaultTab as Tab)
      : (tabs[0]?.id ?? "agenda"),
  );

  function changeTab(t: Tab) {
    setTab(t);
    router.replace(`/admin?tab=${t}`, { scroll: false });
  }

  const planningBarbers = (ownerData?.barbers ?? []).map((b: any) => ({
    id: b.id,
    name: b.users?.full_name ?? b.users?.email ?? "Coiffeur",
  }));

  return (
    <div>
      {/* Page heading + owner stats */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h1
            className="font-serif font-light text-3xl mb-1"
            style={{ color: "var(--charcoal)" }}
          >
            {isOwner ? "Tableau de bord" : "Mon agenda"}
          </h1>
          <div className="gold-rule" />
        </div>
        {isOwner && ownerData && (
          <div
            className="flex gap-6 font-sans text-sm"
            style={{ color: "var(--muted-foreground)" }}
          >
            {[
              { value: ownerData.stats.totalBookings, label: "réservations" },
              { value: ownerData.stats.totalClients, label: "clients" },
              { value: ownerData.stats.activeBarbers, label: "coiffeurs" },
            ].map(({ value, label }) => (
              <div key={label} className="text-right">
                <div
                  className="font-sans font-medium text-xl"
                  style={{ color: "var(--charcoal)" }}
                >
                  {value}
                </div>
                <div className="text-xs tracking-wide">{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      {tabs.length > 1 && (
        <div
          className="flex gap-0 mb-8 overflow-x-auto"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => changeTab(id)}
              className="font-sans text-sm px-5 py-3 -mb-px transition-colors whitespace-nowrap"
              style={{
                color:
                  tab === id ? "var(--charcoal)" : "var(--muted-foreground)",
                borderBottom:
                  tab === id
                    ? "2px solid var(--gold)"
                    : "2px solid transparent",
                fontWeight: tab === id ? 500 : 400,
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Tab content */}
      {tab === "agenda" && barberId && (
        <BarberCalendar
          barberId={barberId}
          availabilities={barberAvailabilities}
        />
      )}
      {tab === "planning" && ownerData && (
        <PlanningSection
          barbers={planningBarbers}
          services={ownerData.services}
        />
      )}
      {tab === "coiffeurs" && ownerData && (
        <BarbersSection
          salonId={ownerData.salonId}
          barbers={ownerData.barbers}
          nonBarberUsers={ownerData.nonBarberUsers}
        />
      )}
      {tab === "prestations" && ownerData && (
        <ServicesSection
          salonId={ownerData.salonId}
          services={ownerData.services}
        />
      )}
      {tab === "fidelite" && ownerData && (
        <LoyaltyRewardsSection
          salonId={ownerData.salonId}
          rewards={ownerData.rewards}
        />
      )}
      {tab === "parametres" && ownerData && (
        <SettingsSection salon={ownerData.salon} />
      )}
    </div>
  );
}

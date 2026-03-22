"use client";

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
  tab: string;
  isOwner: boolean;
  barberId: string | null;
  barberAvailabilities: any[];
  ownerData: OwnerData | null;
}

export default function AdminTabs({
  tab,
  isOwner,
  barberId,
  barberAvailabilities,
  ownerData,
}: Props) {
  const planningBarbers = (ownerData?.barbers ?? []).map((b: any) => ({
    id: b.id,
    name: b.users?.full_name ?? b.users?.email ?? "Coiffeur",
  }));

  return (
    <div>
      {/* Owner stats */}
      {isOwner && ownerData && (
        <div
          className="flex gap-6 font-sans mb-8 pb-8"
          style={{ borderBottom: "1px solid var(--border)" }}
        >
          {[
            { value: ownerData.stats.totalBookings, label: "réservations" },
            { value: ownerData.stats.totalClients, label: "clients" },
            { value: ownerData.stats.activeBarbers, label: "coiffeurs actifs" },
          ].map(({ value, label }) => (
            <div key={label}>
              <div
                className="font-sans font-medium text-2xl"
                style={{ color: "var(--charcoal)" }}
              >
                {value}
              </div>
              <div
                className="font-sans text-xs tracking-wide mt-0.5"
                style={{ color: "var(--muted-foreground)" }}
              >
                {label}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Section content */}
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

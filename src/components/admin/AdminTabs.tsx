"use client";

import dynamic from "next/dynamic";
import ConfigurationSection from "./ConfigurationSection";
import StatsSection from "./StatsSection";
import ClientsSection from "./ClientsSection";
import type { ClientRow } from "./ClientsSection";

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

interface OwnerData {
  salonId: string;
  clients: ClientRow[];
  categories: { id: string; name: string; sort_order: number }[];
  rewards: any[];
  salon: any;
  availabilitiesByBarber: Record<string, any[]>;
  assignedServicesByBarber: Record<string, string[]>;
  assignedBarbersByService: Record<string, string[]>;
  exceptionsByBarber: Record<string, { id: string; date: string }[]>;
  shopClosures: {
    id: string;
    start_date: string;
    end_date: string;
    note: string | null;
  }[];
}

interface Props {
  tab: string;
  barbers: any[];
  services: any[];
  ownerData: OwnerData | null;
}

export default function AdminTabs({
  tab,
  barbers,
  services,
  ownerData,
}: Props) {
  const planningBarbers = barbers.map((b: any) => ({
    id: b.id,
    name: b.users?.full_name ?? b.users?.email ?? "Coiffeur",
  }));

  return (
    <div>
      {tab === "planning" && (
        <PlanningSection barbers={planningBarbers} services={services} />
      )}
      {tab === "configuration" && ownerData && (
        <ConfigurationSection
          salonId={ownerData.salonId}
          barbers={barbers}
          services={services}
          categories={ownerData.categories}
          rewards={ownerData.rewards}
          salon={ownerData.salon}
          availabilitiesByBarber={ownerData.availabilitiesByBarber}
          assignedServicesByBarber={ownerData.assignedServicesByBarber}
          assignedBarbersByService={ownerData.assignedBarbersByService}
          exceptionsByBarber={ownerData.exceptionsByBarber}
          shopClosures={ownerData.shopClosures}
        />
      )}
      {tab === "stats" && ownerData && <StatsSection />}
      {tab === "clients" && ownerData && (
        <ClientsSection clients={ownerData.clients} />
      )}
    </div>
  );
}

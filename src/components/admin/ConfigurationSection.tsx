"use client";

import { useState } from "react";
import BarbersSection from "./BarbersSection";
import ServicesSection from "./ServicesSection";
import LoyaltyRewardsSection from "./LoyaltyRewardsSection";
import SettingsSection from "./SettingsSection";

type Props = {
  salonId: string;
  barbers: any[];
  services: any[];
  rewards: any[];
  salon: any;
  availabilitiesByBarber: Record<string, any[]>;
  assignedServicesByBarber: Record<string, string[]>;
  exceptionsByBarber: Record<string, { id: string; date: string }[]>;
};

const TABS = [
  { id: "coiffeurs", label: "Coiffeurs" },
  { id: "prestations", label: "Prestations" },
  { id: "fidelite", label: "Fidélité" },
  { id: "parametres", label: "Paramètres" },
];

export default function ConfigurationSection({
  salonId,
  barbers,
  services,
  rewards,
  salon,
  availabilitiesByBarber,
  assignedServicesByBarber,
  exceptionsByBarber,
}: Props) {
  const [active, setActive] = useState("coiffeurs");

  return (
    <div>
      {/* Sub-tabs */}
      <div
        className="flex gap-6 mb-8 pb-3"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setActive(id)}
            className="font-sans text-xs tracking-widest uppercase pb-0.5 transition-colors"
            style={{
              color:
                active === id ? "var(--foreground)" : "var(--muted-foreground)",
              borderBottom:
                active === id
                  ? "1.5px solid var(--gold)"
                  : "1.5px solid transparent",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {active === "coiffeurs" && (
        <BarbersSection
          salonId={salonId}
          barbers={barbers}
          allServices={services.map((s: any) => ({
            id: s.id,
            name: s.name,
            category: s.category ?? null,
          }))}
          assignedServicesByBarber={assignedServicesByBarber}
          availabilitiesByBarber={availabilitiesByBarber}
          exceptionsByBarber={exceptionsByBarber}
          openingHours={salon.opening_hours ?? {}}
        />
      )}
      {active === "prestations" && (
        <ServicesSection salonId={salonId} services={services} />
      )}
      {active === "fidelite" && (
        <LoyaltyRewardsSection salonId={salonId} rewards={rewards} />
      )}
      {active === "parametres" && <SettingsSection salon={salon} />}
    </div>
  );
}

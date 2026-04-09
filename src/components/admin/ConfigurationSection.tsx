"use client";

import { useState } from "react";
import BarbersSection from "./BarbersSection";
import ServicesSection from "./ServicesSection";
import LoyaltyRewardsSection from "./LoyaltyRewardsSection";
import SettingsSection from "./SettingsSection";

type ShopClosure = {
  id: string;
  start_date: string;
  end_date: string;
  note: string | null;
};

type Category = { id: string; name: string; sort_order: number };

type Props = {
  salonId: string;
  barbers: any[];
  services: any[];
  categories: Category[];
  rewards: any[];
  salon: any;
  availabilitiesByBarber: Record<string, any[]>;
  assignedServicesByBarber: Record<string, string[]>;
  assignedBarbersByService: Record<string, string[]>;
  exceptionsByBarber: Record<string, { id: string; date: string }[]>;
  shopClosures: ShopClosure[];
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
  categories,
  rewards,
  salon,
  availabilitiesByBarber,
  assignedServicesByBarber,
  assignedBarbersByService,
  exceptionsByBarber,
  shopClosures,
}: Props) {
  const [active, setActive] = useState("coiffeurs");

  return (
    <div>
      {/* Sub-tabs */}
      <div
        role="tablist"
        aria-label="Configuration"
        className="flex gap-6 mb-8 pb-3"
        style={{ borderBottom: "1px solid var(--border)" }}
      >
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            role="tab"
            aria-selected={active === id}
            aria-controls={`tabpanel-${id}`}
            id={`tab-${id}`}
            onClick={() => setActive(id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const idx = TABS.findIndex((t) => t.id === id);
              const newIdx =
                e.key === "ArrowRight"
                  ? (idx + 1) % TABS.length
                  : (idx - 1 + TABS.length) % TABS.length;
              const newId = TABS[newIdx].id;
              setActive(newId);
              document.getElementById(`tab-${newId}`)?.focus();
            }}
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

      <div
        role="tabpanel"
        id="tabpanel-coiffeurs"
        aria-labelledby="tab-coiffeurs"
        hidden={active !== "coiffeurs"}
      >
        <BarbersSection
          salonId={salonId}
          barbers={barbers}
          allServices={services.map((s: any) => ({
            id: s.id,
            name: s.name,
            category:
              categories.find((c) => c.id === s.category_id)?.name ?? null,
          }))}
          assignedServicesByBarber={assignedServicesByBarber}
          availabilitiesByBarber={availabilitiesByBarber}
          exceptionsByBarber={exceptionsByBarber}
          openingHours={salon.opening_hours ?? {}}
        />
      </div>
      <div
        role="tabpanel"
        id="tabpanel-prestations"
        aria-labelledby="tab-prestations"
        hidden={active !== "prestations"}
      >
        <ServicesSection
          salonId={salonId}
          services={services}
          categories={categories}
          barbers={barbers}
          assignedBarbersByService={assignedBarbersByService}
        />
      </div>
      <div
        role="tabpanel"
        id="tabpanel-fidelite"
        aria-labelledby="tab-fidelite"
        hidden={active !== "fidelite"}
      >
        <LoyaltyRewardsSection salonId={salonId} rewards={rewards} />
      </div>
      <div
        role="tabpanel"
        id="tabpanel-parametres"
        aria-labelledby="tab-parametres"
        hidden={active !== "parametres"}
      >
        <SettingsSection
          salon={salon}
          salonId={salonId}
          shopClosures={shopClosures}
        />
      </div>
    </div>
  );
}

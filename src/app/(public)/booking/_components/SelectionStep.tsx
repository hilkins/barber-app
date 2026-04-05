"use client";

import { useEffect, useState } from "react";
import { format, addDays } from "date-fns";
import { fr } from "date-fns/locale";

interface Service {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  duration_min: number;
  price_cents: number;
}

const CATEGORY_ORDER = [
  "Cheveux",
  "Formules",
  "Barbe",
  "Soins du visage",
  "Locks",
];

function groupByCategory(
  services: Service[],
): { cat: string; items: Service[] }[] {
  const map: Record<string, Service[]> = {};
  for (const s of services) {
    const cat = s.category ?? "Autres";
    if (!map[cat]) map[cat] = [];
    map[cat].push(s);
  }
  const ordered = [
    ...CATEGORY_ORDER.filter((c) => map[c]),
    ...Object.keys(map).filter((c) => !CATEGORY_ORDER.includes(c)),
  ];
  return ordered.map((cat) => ({ cat, items: map[cat] }));
}
interface Barber {
  id: string;
  bio: string | null;
  photo_url: string | null;
  users: { full_name: string | null } | null;
}
interface Slot {
  start: string;
  startISO: string;
  endISO: string;
  barberId?: string; // present when loaded in any-barber mode
}

const ANY_BARBER: Barber = {
  id: "any",
  bio: null,
  photo_url: null,
  users: { full_name: "Pas de préférence" },
};

export interface SelectionResult {
  barberId: string;
  barberName: string;
  serviceId: string;
  serviceName: string;
  serviceDurationMin: number;
  servicePriceCents: number;
  startAt: string;
  slotDisplay: string;
}

interface Props {
  salonId: string;
  onSelect: (result: SelectionResult) => void;
}

const STEP_LABEL: React.CSSProperties = {
  color: "var(--foreground)",
};
const MUTED: React.CSSProperties = { color: "var(--muted-foreground)" };
const CARD_BASE: React.CSSProperties = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
};
const CARD_SELECTED: React.CSSProperties = {
  background: "var(--gold-light)",
  border: "1px solid var(--gold)",
  borderRadius: "2px",
};
const CARD_HOVER_BORDER = "var(--gold)";

function SectionHeading({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="font-serif font-light text-xl" style={STEP_LABEL}>
        {children}
      </h2>
      {action}
    </div>
  );
}

function ModifyButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-70"
      style={{
        color: "var(--gold)",
        borderBottom: "1px solid var(--gold)",
        paddingBottom: "1px",
      }}
    >
      Modifier
    </button>
  );
}

function CollapsedRow({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="px-4 py-3 flex items-center gap-3 rounded-sm"
      style={{ background: "var(--muted)", border: "1px solid var(--border)" }}
    >
      {children}
    </div>
  );
}

function SelectableCard({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left px-4 py-3.5 rounded-sm transition-colors"
      style={selected ? CARD_SELECTED : CARD_BASE}
      onMouseEnter={(e) => {
        if (!selected)
          (e.currentTarget as HTMLElement).style.borderColor =
            CARD_HOVER_BORDER;
      }}
      onMouseLeave={(e) => {
        if (!selected)
          (e.currentTarget as HTMLElement).style.borderColor = "var(--border)";
      }}
    >
      {children}
    </button>
  );
}

export default function SelectionStep({ salonId, onSelect }: Props) {
  const [services, setServices] = useState<Service[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [openCategory, setOpenCategory] = useState<string | null>(null);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [serviceCollapsed, setServiceCollapsed] = useState(false);

  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [loadingBarbers, setLoadingBarbers] = useState(false);
  const [selectedBarber, setSelectedBarber] = useState<Barber | null>(null);
  const [barberCollapsed, setBarberCollapsed] = useState(false);

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

  const days = Array.from({ length: 14 }, (_, i) => addDays(new Date(), i));

  useEffect(() => {
    fetch(`/api/services?salonId=${salonId}`)
      .then((r) => r.json())
      .then((data: Service[]) => {
        setServices(data);
        // Open first category by default
        const firstCat = data[0]?.category ?? (data.length ? "Autres" : null);
        setOpenCategory(firstCat);
        setLoadingServices(false);
      })
      .catch(() => setLoadingServices(false));
  }, [salonId]);

  function selectService(service: Service) {
    setSelectedService(service);
    setServiceCollapsed(true);
    setSelectedBarber(null);
    setBarberCollapsed(false);
    setSlots([]);
    setSelectedSlot(null);
    setLoadingBarbers(true);
    fetch(`/api/barbers?salonId=${salonId}&serviceId=${service.id}`)
      .then((r) => r.json())
      .then((data) => {
        setBarbers(data);
        setLoadingBarbers(false);
      })
      .catch(() => setLoadingBarbers(false));
  }

  function selectBarber(barber: Barber) {
    setSelectedBarber(barber);
    setBarberCollapsed(true);
    setSelectedSlot(null);
    setSelectedDate(new Date());
    loadSlots(barber, new Date());
  }

  function loadSlots(barber: Barber, date: Date) {
    if (!selectedService) return;
    setLoadingSlots(true);
    setSlots([]);
    setSelectedSlot(null);
    const dateStr = format(date, "yyyy-MM-dd");
    const url =
      barber.id === "any"
        ? `/api/slots?salonId=${salonId}&serviceId=${selectedService.id}&date=${dateStr}&duration=${selectedService.duration_min}`
        : `/api/slots?barberId=${barber.id}&date=${dateStr}&duration=${selectedService.duration_min}`;
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        setSlots(data);
        setLoadingSlots(false);
      })
      .catch(() => setLoadingSlots(false));
  }

  function handleDateChange(date: Date) {
    setSelectedDate(date);
    if (selectedBarber) loadSlots(selectedBarber, date);
  }

  function handleConfirm() {
    if (!selectedService || !selectedBarber || !selectedSlot) return;
    // In any-barber mode the resolved barberId comes from the slot
    const resolvedBarberId =
      selectedBarber.id === "any"
        ? (selectedSlot.barberId ?? "")
        : selectedBarber.id;
    onSelect({
      barberId: resolvedBarberId,
      barberName: selectedBarber.users?.full_name ?? "Coiffeur",
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      serviceDurationMin: selectedService.duration_min,
      servicePriceCents: selectedService.price_cents,
      startAt: selectedSlot.startISO,
      slotDisplay: `${format(selectedDate, "d MMMM", { locale: fr })} à ${selectedSlot.start}`,
    });
  }

  if (loadingServices) {
    return (
      <div className="py-12 text-center">
        <p className="font-sans text-sm" style={MUTED}>
          Chargement…
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 1 — Service */}
      <div>
        <SectionHeading
          action={
            serviceCollapsed && selectedService ? (
              <ModifyButton
                onClick={() => {
                  setServiceCollapsed(false);
                  setSelectedBarber(null);
                  setBarberCollapsed(false);
                  setSlots([]);
                  setSelectedSlot(null);
                }}
              />
            ) : undefined
          }
        >
          Prestation
        </SectionHeading>

        {serviceCollapsed && selectedService ? (
          <CollapsedRow>
            <span
              className="font-sans font-medium text-sm flex-1"
              style={{ color: "var(--foreground)" }}
            >
              {selectedService.name}
            </span>
            <span className="font-sans text-xs" style={MUTED}>
              {selectedService.duration_min} min ·{" "}
              {selectedService.price_cents === 0
                ? "Sur devis"
                : `${(selectedService.price_cents / 100).toFixed(2)} €`}
            </span>
          </CollapsedRow>
        ) : services.length === 0 ? (
          <p className="font-sans text-sm" style={MUTED}>
            Aucune prestation disponible.
          </p>
        ) : (
          <div className="space-y-3">
            {groupByCategory(services).map(({ cat, items }) => {
              const isOpen = openCategory === cat;
              return (
                <div
                  key={cat}
                  style={{
                    border: "1px solid var(--border)",
                    borderRadius: "2px",
                    overflow: "hidden",
                  }}
                >
                  {/* Category header */}
                  <button
                    type="button"
                    onClick={() =>
                      setOpenCategory((prev) => (prev === cat ? null : cat))
                    }
                    className="w-full flex items-center justify-between px-4 py-3 transition-colors"
                    style={{
                      background: isOpen ? "var(--secondary)" : "var(--card)",
                    }}
                  >
                    <span
                      className="font-sans text-xs tracking-widest uppercase"
                      style={{ color: "var(--muted-foreground)" }}
                    >
                      {cat}
                    </span>
                    <span
                      className="font-sans text-xs transition-transform"
                      style={{
                        color: "var(--muted-foreground)",
                        transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                        display: "inline-block",
                      }}
                    >
                      ▾
                    </span>
                  </button>

                  {/* Services list */}
                  {isOpen && (
                    <div style={{ borderTop: "1px solid var(--border)" }}>
                      {items.map((s, i) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => selectService(s)}
                          className="w-full text-left px-4 py-3.5 transition-colors"
                          style={{
                            background:
                              selectedService?.id === s.id
                                ? "var(--gold-light)"
                                : "var(--card)",
                            borderTop:
                              i > 0 ? "1px solid var(--border)" : undefined,
                            outline:
                              selectedService?.id === s.id
                                ? "1px solid var(--gold)"
                                : undefined,
                            outlineOffset: "-1px",
                          }}
                          onMouseEnter={(e) => {
                            if (selectedService?.id !== s.id)
                              (e.currentTarget as HTMLElement).style.outline =
                                `1px solid ${CARD_HOVER_BORDER}`;
                          }}
                          onMouseLeave={(e) => {
                            if (selectedService?.id !== s.id)
                              (e.currentTarget as HTMLElement).style.outline =
                                "none";
                          }}
                        >
                          <div className="flex justify-between items-start gap-4">
                            <div>
                              <div
                                className="font-sans font-medium text-sm"
                                style={{ color: "var(--foreground)" }}
                              >
                                {s.name}
                              </div>
                              {s.description && (
                                <div
                                  className="font-sans text-xs mt-0.5 italic"
                                  style={MUTED}
                                >
                                  {s.description}
                                </div>
                              )}
                              <div
                                className="font-sans text-xs mt-0.5"
                                style={MUTED}
                              >
                                {s.duration_min} min
                              </div>
                            </div>
                            <div
                              className="font-sans font-medium text-sm shrink-0"
                              style={{ color: "var(--foreground)" }}
                            >
                              {s.price_cents === 0
                                ? "Sur devis"
                                : `${(s.price_cents / 100).toFixed(2)} €`}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2 — Barber (after service selected) */}
      {selectedService && (
        <div>
          <SectionHeading
            action={
              barberCollapsed && selectedBarber ? (
                <ModifyButton
                  onClick={() => {
                    setBarberCollapsed(false);
                    setSlots([]);
                    setSelectedSlot(null);
                  }}
                />
              ) : undefined
            }
          >
            Coiffeur
          </SectionHeading>

          {barberCollapsed && selectedBarber ? (
            <CollapsedRow>
              {selectedBarber.photo_url && selectedBarber.id !== "any" && (
                <img
                  src={selectedBarber.photo_url}
                  alt=""
                  className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                />
              )}
              <span
                className="font-sans font-medium text-sm"
                style={{ color: "var(--foreground)" }}
              >
                {selectedBarber.users?.full_name ?? "Coiffeur"}
              </span>
            </CollapsedRow>
          ) : loadingBarbers ? (
            <p className="font-sans text-sm" style={MUTED}>
              Chargement…
            </p>
          ) : barbers.length === 0 ? (
            <p className="font-sans text-sm" style={MUTED}>
              Aucun coiffeur disponible pour cette prestation.
            </p>
          ) : (
            <div className="grid gap-2">
              {[ANY_BARBER, ...barbers].map((b) => (
                <SelectableCard
                  key={b.id}
                  selected={selectedBarber?.id === b.id}
                  onClick={() => selectBarber(b)}
                >
                  <div className="flex items-center gap-3">
                    {b.photo_url && (
                      <img
                        src={b.photo_url}
                        alt=""
                        className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                      />
                    )}
                    <div>
                      <div
                        className="font-sans font-medium text-sm"
                        style={{ color: "var(--foreground)" }}
                      >
                        {b.users?.full_name ?? "Coiffeur"}
                      </div>
                      {b.bio && (
                        <div className="font-sans text-xs mt-0.5" style={MUTED}>
                          {b.bio}
                        </div>
                      )}
                    </div>
                  </div>
                </SelectableCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3 — Date + Slot */}
      {barberCollapsed && selectedBarber && selectedService && (
        <div>
          <SectionHeading>Créneau</SectionHeading>

          {/* Date strip */}
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-1 px-1">
            {days.map((d) => {
              const isSelected =
                format(d, "yyyy-MM-dd") === format(selectedDate, "yyyy-MM-dd");
              return (
                <button
                  key={d.toISOString()}
                  onClick={() => handleDateChange(d)}
                  className="flex-shrink-0 px-3 py-2 rounded-sm text-center transition-colors"
                  style={{
                    background: isSelected ? "var(--primary)" : "var(--card)",
                    border: `1px solid ${isSelected ? "var(--primary)" : "var(--border)"}`,
                    color: isSelected
                      ? "var(--primary-foreground)"
                      : "var(--foreground)",
                    minWidth: "52px",
                  }}
                >
                  <div className="font-sans text-xs uppercase tracking-wide">
                    {format(d, "EEE", { locale: fr })}
                  </div>
                  <div className="font-sans text-sm font-medium mt-0.5">
                    {format(d, "d", { locale: fr })}
                  </div>
                  <div className="font-sans text-xs" style={{ opacity: 0.7 }}>
                    {format(d, "MMM", { locale: fr })}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Slots */}
          {loadingSlots && (
            <p className="font-sans text-sm text-center py-4" style={MUTED}>
              Chargement…
            </p>
          )}
          {!loadingSlots && slots.length === 0 && (
            <p className="font-sans text-sm text-center py-4" style={MUTED}>
              Aucun créneau disponible ce jour.
            </p>
          )}
          {!loadingSlots && slots.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {slots.map((s) => {
                const isSelected = selectedSlot?.startISO === s.startISO;
                return (
                  <button
                    key={s.startISO}
                    onClick={() => setSelectedSlot(s)}
                    className="py-2 rounded-sm font-sans text-sm transition-colors"
                    style={{
                      background: isSelected ? "var(--gold)" : "var(--card)",
                      border: `1px solid ${isSelected ? "var(--gold)" : "var(--border)"}`,
                      color: isSelected
                        ? "var(--charcoal)"
                        : "var(--foreground)",
                      fontWeight: isSelected ? 500 : 400,
                    }}
                    onMouseEnter={(e) => {
                      if (!isSelected)
                        (e.currentTarget as HTMLElement).style.borderColor =
                          CARD_HOVER_BORDER;
                    }}
                    onMouseLeave={(e) => {
                      if (!isSelected)
                        (e.currentTarget as HTMLElement).style.borderColor =
                          "var(--border)";
                    }}
                  >
                    {s.start}
                  </button>
                );
              })}
            </div>
          )}

          {/* Confirm summary */}
          {selectedSlot && (
            <div
              className="mt-6 pt-5"
              style={{ borderTop: "1px solid var(--border)" }}
            >
              <p className="font-sans text-sm mb-4" style={MUTED}>
                <span style={{ color: "var(--foreground)", fontWeight: 500 }}>
                  {selectedService.name}
                </span>{" "}
                avec{" "}
                <span style={{ color: "var(--foreground)", fontWeight: 500 }}>
                  {selectedBarber.users?.full_name ?? "Coiffeur"}
                </span>
                {" · "}
                {format(selectedDate, "d MMMM", { locale: fr })} à{" "}
                {selectedSlot.start}
              </p>
              <button
                onClick={handleConfirm}
                className="w-full py-3.5 rounded-sm font-sans text-sm tracking-widest uppercase transition-opacity hover:opacity-90"
                style={{ background: "var(--gold)", color: "var(--charcoal)" }}
              >
                Continuer
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

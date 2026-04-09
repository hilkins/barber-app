"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTheme } from "next-themes";
import { useNextCalendarApp, ScheduleXCalendar } from "@schedule-x/react";
import { createViewWeek, createViewDay } from "@schedule-x/calendar";
import { createCurrentTimePlugin } from "@schedule-x/current-time";
import "@schedule-x/theme-default/dist/index.css";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { getWeekBookings } from "@/actions/booking";
import { createAdminBooking, getBarberDayBookings } from "@/actions/admin";
import BookingModal from "@/components/calendar/BookingModal";
import {
  currentMondayStr,
  bookingToEvent,
  clientName,
} from "@/components/calendar/utils";
import type { Booking } from "@/components/calendar/types";

function TimeGridEvent({ calendarEvent }: { calendarEvent: any }) {
  const booking: Booking | undefined = calendarEvent._booking;
  const serviceColor = booking?.services?.color;
  const name = booking ? clientName(booking) : calendarEvent.title;
  const serviceName = booking?.services?.name;
  const startTime = booking?.start_at
    ? format(new Date(booking.start_at), "HH:mm")
    : null;

  return (
    <div
      style={{
        padding: "2px 5px",
        height: "100%",
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 4,
          marginBottom: 1,
        }}
      >
        {startTime && (
          <span
            style={{
              fontSize: "0.6rem",
              opacity: 0.65,
              fontVariantNumeric: "tabular-nums",
              flexShrink: 0,
            }}
          >
            {startTime}
          </span>
        )}
        {serviceColor && (
          <span
            style={{
              display: "inline-block",
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: serviceColor,
              border: "1.5px solid rgba(255,255,255,0.7)",
              flexShrink: 0,
            }}
          />
        )}
      </div>
      <div
        style={{
          fontSize: "0.7rem",
          fontWeight: 600,
          lineHeight: 1.35,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {name}
      </div>
      {serviceName && (
        <div
          style={{
            fontSize: "0.65rem",
            lineHeight: 1.3,
            opacity: 0.7,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {serviceName}
        </div>
      )}
    </div>
  );
}

interface ClientResult {
  id: string;
  full_name: string | null;
  email: string;
}

// Per-barber palette: main = filter button dot, container = event background
const BARBER_PALETTE = [
  {
    main: "oklch(0.715 0.098 78)",
    container: "oklch(0.92 0.04 78)",
    onContainer: "oklch(0.165 0.005 85)",
  },
  {
    main: "oklch(0.60 0.15 290)",
    container: "oklch(0.93 0.05 290)",
    onContainer: "oklch(0.25 0.08 290)",
  },
  {
    main: "oklch(0.55 0.14 160)",
    container: "oklch(0.93 0.05 160)",
    onContainer: "oklch(0.25 0.08 160)",
  },
  {
    main: "oklch(0.60 0.14 25)",
    container: "oklch(0.93 0.05 25)",
    onContainer: "oklch(0.30 0.09 25)",
  },
  {
    main: "oklch(0.58 0.13 200)",
    container: "oklch(0.93 0.05 200)",
    onContainer: "oklch(0.28 0.08 200)",
  },
  {
    main: "oklch(0.57 0.15 330)",
    container: "oklch(0.93 0.05 330)",
    onContainer: "oklch(0.28 0.09 330)",
  },
];

interface Service {
  id: string;
  name: string;
  duration_min: number;
}

interface Props {
  barbers?: { id: string; name: string }[];
  services?: Service[];
}

const SELECT_STYLE: React.CSSProperties = {
  padding: "0.375rem 0.75rem",
  fontFamily: "var(--font-jost, sans-serif)",
  fontSize: "0.875rem",
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
  color: "var(--foreground)",
  outline: "none",
};

const INPUT_STYLE: React.CSSProperties = {
  width: "100%",
  padding: "0.5rem 0.75rem",
  fontFamily: "var(--font-jost, sans-serif)",
  fontSize: "0.875rem",
  background: "var(--background)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
  color: "var(--foreground)",
  outline: "none",
};

export default function PlanningSection({
  barbers = [],
  services = [],
}: Props) {
  const { resolvedTheme } = useTheme();
  const [filterBarberId, setFilterBarberId] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [newSlot, setNewSlot] = useState<{ date: string; time: string } | null>(
    null,
  );
  const [newForm, setNewForm] = useState({
    barberId: "",
    serviceId: "",
    clientEmail: "",
  });
  const [dayBookings, setDayBookings] = useState<
    { start_at: string; end_at: string }[]
  >([]);
  const [clientSearch, setClientSearch] = useState("");
  const [clientResults, setClientResults] = useState<ClientResult[]>([]);
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const clientSearchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPending, startTransition] = useTransition();

  const calendarRef = useRef<any>(null);
  const calendarWrapperRef = useRef<HTMLDivElement>(null);
  const rangeRef = useRef<string>(currentMondayStr());
  const filterRef = useRef(filterBarberId);
  filterRef.current = filterBarberId;

  const STATUS_KEYS = [
    "pending",
    "confirmed",
    "completed",
    "no_show",
    "no_show_failed",
  ];

  const calendarsConfig = Object.fromEntries(
    barbers.flatMap((b, i) => {
      const palette = BARBER_PALETTE[i % BARBER_PALETTE.length];
      return STATUS_KEYS.map((status) => [
        `${b.id}_${status}`,
        {
          colorName: `${b.id}_${status}`,
          lightColors: {
            main: palette.main,
            container: palette.container,
            onContainer: palette.onContainer,
          },
        },
      ]);
    }),
  );

  function updatePastOverlays() {
    if (!calendarWrapperRef.current) return;
    const now = new Date();
    const nowDateStr = now.toLocaleDateString("en-CA"); // YYYY-MM-DD local
    const DAY_START_MIN = 9 * 60;
    const DAY_END_MIN = 20 * 60;
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const todayPercent = Math.min(
      100,
      Math.max(
        0,
        ((nowMin - DAY_START_MIN) / (DAY_END_MIN - DAY_START_MIN)) * 100,
      ),
    );

    const dateElements = calendarWrapperRef.current.querySelectorAll(
      ".sx__week-grid__date",
    );
    const timeGridDays =
      calendarWrapperRef.current.querySelectorAll(".sx__time-grid-day");
    const weekStart = new Date(rangeRef.current + "T00:00:00");

    dateElements.forEach((_, i) => {
      const colDate = new Date(weekStart);
      colDate.setDate(colDate.getDate() + i);
      const colDateStr = colDate.toLocaleDateString("en-CA");

      const isPast = colDateStr < nowDateStr;
      const isToday = colDateStr === nowDateStr;

      const timeGridDay = timeGridDays[i] as HTMLElement | undefined;
      if (!timeGridDay) return;

      const existing = timeGridDay.querySelector(".sx-past-overlay");
      if (existing) existing.remove();

      if (!isPast && !isToday) return;

      const overlay = document.createElement("div");
      overlay.className = "sx-past-overlay";
      const h = isPast ? "100%" : `${todayPercent}%`;
      overlay.style.cssText = `position:absolute;top:0;left:0;right:0;height:${h};background:rgba(0,0,0,0.06);pointer-events:none;z-index:999;`;
      timeGridDay.appendChild(overlay);
    });
  }

  async function loadBookings() {
    if (!calendarRef.current) return;
    const data = await getWeekBookings(
      rangeRef.current,
      filterRef.current || undefined,
    );
    calendarRef.current.events.set(
      (data ?? []).map((b) => {
        const booking = b as unknown as Booking;
        const status = STATUS_KEYS.includes(booking.status)
          ? booking.status
          : "confirmed";
        return bookingToEvent(booking, `${booking.barber_id}_${status}`);
      }),
    );
  }

  const calendarApp = useNextCalendarApp({
    views: [createViewWeek(), createViewDay()],
    locale: "fr-FR",
    firstDayOfWeek: 1,
    weekOptions: { nDays: 6 },
    timezone: "Europe/Paris",
    calendars: calendarsConfig,
    dayBoundaries: { start: "09:00", end: "20:00" },
    plugins: [createCurrentTimePlugin({ fullWeekWidth: true })],
    callbacks: {
      onRangeUpdate: (range: any) => {
        rangeRef.current = range.start.toPlainDate().toString();
        loadBookings();
        setTimeout(updatePastOverlays, 100);
      },
      onEventClick: (event: any) => {
        if (event._booking) setSelectedBooking(event._booking as Booking);
      },
      onClickDateTime: (dateTime: any) => {
        const date = dateTime.toPlainDate().toString();
        const h = String(dateTime.hour).padStart(2, "0");
        const m = String(Math.floor(dateTime.minute / 15) * 15).padStart(
          2,
          "0",
        );
        const clickedAt = new Date(`${date}T${h}:${m}:00`);
        if (clickedAt < new Date()) return;
        setNewForm({
          barberId: filterBarberId || barbers[0]?.id || "",
          serviceId: services[0]?.id ?? "",
          clientEmail: "",
        });
        setNewSlot({ date, time: `${h}:${m}` });
      },
    },
  });

  useEffect(() => {
    calendarRef.current = calendarApp;
    if (!calendarApp) return;
    loadBookings();
    // Give schedule-x a tick to paint the DOM before overlaying
    const t = setTimeout(updatePastOverlays, 100);
    return () => clearTimeout(t);
  }, [calendarApp]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Refresh overlay every minute so today's grey area advances with time
    const id = setInterval(updatePastOverlays, 60_000);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const isDark = resolvedTheme === "dark";

    const applyTheme = () => {
      document
        .querySelectorAll(
          ".sx__calendar-wrapper, .sx__date-picker-wrapper, .sx__date-picker-popup",
        )
        .forEach((el) => el.classList.toggle("is-dark", isDark));
    };

    applyTheme();

    // Date picker popup is injected dynamically — watch for it
    const observer = new MutationObserver(applyTheme);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [resolvedTheme]);

  useEffect(() => {
    if (!newSlot || !newForm.barberId) {
      setDayBookings([]);
      return;
    }
    getBarberDayBookings(newForm.barberId, newSlot.date).then(setDayBookings);
  }, [newSlot, newForm.barberId]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleBookingAction(action: () => Promise<any>, msg: string) {
    startTransition(async () => {
      const res = await action();
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success(msg);
        setSelectedBooking(null);
        loadBookings();
      }
    });
  }

  function handleClientSearchChange(value: string) {
    setClientSearch(value);
    setNewForm((f) => ({ ...f, clientEmail: value }));
    setShowClientDropdown(true);
    if (clientSearchRef.current) clearTimeout(clientSearchRef.current);
    if (value.length < 2) {
      setClientResults([]);
      return;
    }
    clientSearchRef.current = setTimeout(async () => {
      const res = await fetch(
        `/api/clients/search?q=${encodeURIComponent(value)}`,
      );
      const data = await res.json();
      setClientResults(data);
    }, 250);
  }

  function selectClient(client: ClientResult) {
    setClientSearch(
      client.full_name ? `${client.full_name} <${client.email}>` : client.email,
    );
    setNewForm((f) => ({ ...f, clientEmail: client.email }));
    setClientResults([]);
    setShowClientDropdown(false);
  }

  function handleCreateBooking() {
    if (
      !newSlot ||
      !newForm.barberId ||
      !newForm.serviceId ||
      !newForm.clientEmail
    )
      return;
    startTransition(async () => {
      const startAt = new Date(
        `${newSlot.date}T${newSlot.time}:00`,
      ).toISOString();
      const res = await createAdminBooking({
        barberId: newForm.barberId,
        serviceId: newForm.serviceId,
        startAt,
        clientEmail: newForm.clientEmail,
      });
      if (res?.error) {
        toast.error(res.error);
      } else {
        toast.success("Rendez-vous créé");
        setNewSlot(null);
        setClientSearch("");
        setClientResults([]);
        loadBookings();
      }
    });
  }

  return (
    <div ref={calendarWrapperRef}>
      {barbers.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <button
            onClick={() => {
              setFilterBarberId("");
              filterRef.current = "";
              loadBookings();
            }}
            className="flex items-center gap-1.5 font-sans text-xs px-3 py-1.5 rounded-sm transition-all"
            style={
              filterBarberId === ""
                ? {
                    background: "var(--primary)",
                    color: "var(--primary-foreground)",
                    border: "1px solid var(--primary)",
                  }
                : {
                    background: "var(--card)",
                    color: "var(--foreground)",
                    border: "1px solid var(--border)",
                  }
            }
          >
            Tous
          </button>
          {barbers.map((b, i) => {
            const color = BARBER_PALETTE[i % BARBER_PALETTE.length].main;
            const selected = filterBarberId === b.id;
            return (
              <button
                key={b.id}
                onClick={() => {
                  setFilterBarberId(b.id);
                  filterRef.current = b.id;
                  loadBookings();
                }}
                className="flex items-center gap-1.5 font-sans text-xs px-3 py-1.5 rounded-sm transition-all"
                style={
                  selected
                    ? {
                        background: color,
                        color: "var(--charcoal)",
                        border: `1px solid ${color}`,
                      }
                    : {
                        background: "var(--card)",
                        color: "var(--foreground)",
                        border: "1px solid var(--border)",
                      }
                }
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ background: color }}
                />
                {b.name}
              </button>
            );
          })}
        </div>
      )}

      <ScheduleXCalendar
        calendarApp={calendarApp}
        customComponents={{ timeGridEvent: TimeGridEvent }}
      />

      {selectedBooking && (
        <BookingModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onAction={handleBookingAction}
          isPending={isPending}
          showBarber
        />
      )}

      {newSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "oklch(0.165 0.005 85 / 0.5)" }}
          onClick={() => {
            setNewSlot(null);
            setClientSearch("");
            setClientResults([]);
          }}
        >
          <div
            className="w-full max-w-sm"
            style={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "2px",
              padding: "1.5rem",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-1">
              <p
                className="font-serif font-light text-xl"
                style={{ color: "var(--foreground)" }}
              >
                Nouveau rendez-vous
              </p>
              <button
                onClick={() => {
                  setNewSlot(null);
                  setClientSearch("");
                  setClientResults([]);
                }}
                className="transition-opacity hover:opacity-60"
                style={{
                  color: "var(--muted-foreground)",
                  fontSize: "1.25rem",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
            <div className="gold-rule mb-4" />

            <p
              className="font-sans text-sm mb-4"
              style={{ color: "var(--muted-foreground)" }}
            >
              {format(new Date(newSlot.date), "d MMMM yyyy", { locale: fr })} à{" "}
              {newSlot.time}
            </p>

            <div className="space-y-3 mb-5">
              {barbers.length > 0 && (
                <div>
                  <label
                    className="block font-sans text-xs tracking-widest uppercase mb-1"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    Coiffeur
                  </label>
                  <select
                    style={{ ...SELECT_STYLE, width: "100%" }}
                    value={newForm.barberId}
                    onChange={(e) =>
                      setNewForm((f) => ({ ...f, barberId: e.target.value }))
                    }
                  >
                    {barbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  className="block font-sans text-xs tracking-widest uppercase mb-1"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Prestation
                </label>
                <select
                  style={{ ...SELECT_STYLE, width: "100%" }}
                  value={newForm.serviceId}
                  onChange={(e) =>
                    setNewForm((f) => ({ ...f, serviceId: e.target.value }))
                  }
                >
                  <option value="">Choisir une prestation</option>
                  {services
                    .filter((s) => {
                      if (!newSlot) return true;
                      const slotStart = new Date(
                        `${newSlot.date}T${newSlot.time}:00`,
                      ).getTime();
                      const slotEnd = slotStart + s.duration_min * 60 * 1000;
                      return !dayBookings.some((b) => {
                        const bStart = new Date(b.start_at).getTime();
                        const bEnd = new Date(b.end_at).getTime();
                        return slotStart < bEnd && slotEnd > bStart;
                      });
                    })
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.duration_min} min)
                      </option>
                    ))}
                </select>
              </div>

              <div className="relative">
                <label
                  className="block font-sans text-xs tracking-widest uppercase mb-1"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Client
                </label>
                <input
                  type="text"
                  placeholder="Rechercher par nom ou email…"
                  value={clientSearch}
                  onChange={(e) => handleClientSearchChange(e.target.value)}
                  onFocus={() =>
                    clientResults.length > 0 && setShowClientDropdown(true)
                  }
                  onBlur={() =>
                    setTimeout(() => setShowClientDropdown(false), 150)
                  }
                  style={INPUT_STYLE}
                  autoComplete="off"
                />
                {showClientDropdown && clientResults.length > 0 && (
                  <div
                    className="absolute z-10 w-full mt-0.5 shadow-md"
                    style={{
                      background: "var(--card)",
                      border: "1px solid var(--border)",
                      borderRadius: "2px",
                    }}
                  >
                    {clientResults.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={() => selectClient(c)}
                        className="w-full text-left px-3 py-2 font-sans text-sm transition-colors hover:bg-muted"
                        style={{ color: "var(--foreground)" }}
                      >
                        {c.full_name && (
                          <span className="font-medium">{c.full_name}</span>
                        )}
                        <span
                          className="ml-1 text-xs"
                          style={{ color: "var(--muted-foreground)" }}
                        >
                          {c.email}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              className="w-full font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-90 disabled:opacity-40"
              disabled={
                isPending ||
                !newForm.barberId ||
                !newForm.serviceId ||
                !newForm.clientEmail
              }
              onClick={handleCreateBooking}
              style={{
                padding: "0.75rem",
                background: "var(--primary)",
                color: "var(--primary-foreground)",
                borderRadius: "2px",
                border: "none",
              }}
            >
              Créer le rendez-vous
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

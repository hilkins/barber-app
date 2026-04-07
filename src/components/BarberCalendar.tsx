"use client";

import { useEffect, useRef, useState, useTransition, useMemo } from "react";
import { useTheme } from "next-themes";
import { useNextCalendarApp, ScheduleXCalendar } from "@schedule-x/react";
import { createViewWeek, createViewDay } from "@schedule-x/calendar";
import "@schedule-x/theme-default/dist/index.css";
import { format } from "date-fns";
import { toast } from "sonner";
import { getWeekBookings } from "@/actions/booking";
import { upsertAvailability, deleteAvailability } from "@/actions/availability";
import BookingModal from "@/components/calendar/BookingModal";
import {
  currentMondayStr,
  localTimeToZDT,
  bookingToEvent,
} from "@/components/calendar/utils";
import type { Booking } from "@/components/calendar/types";

interface Availability {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

interface Props {
  barberId: string;
  availabilities: Availability[];
}

const CALENDARS = {
  confirmed: {
    colorName: "confirmed",
    lightColors: {
      main: "oklch(0.715 0.098 78)",
      container: "oklch(0.92 0.04 78)",
      onContainer: "oklch(0.165 0.005 85)",
    },
  },
  completed: {
    colorName: "completed",
    lightColors: {
      main: "oklch(0.50 0.014 78)",
      container: "oklch(0.96 0.008 85)",
      onContainer: "oklch(0.35 0.008 85)",
    },
  },
  no_show: {
    colorName: "no_show",
    lightColors: {
      main: "oklch(0.577 0.245 27.325)",
      container: "oklch(0.95 0.04 25)",
      onContainer: "oklch(0.45 0.1 25)",
    },
  },
  no_show_failed: {
    colorName: "no_show_failed",
    lightColors: {
      main: "oklch(0.577 0.245 27.325)",
      container: "oklch(0.95 0.04 25)",
      onContainer: "oklch(0.45 0.1 25)",
    },
  },
};

const DAYS_FR = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];

function buildBackgroundEvents(availabilities: Availability[]) {
  if (!availabilities.length) return [];
  const events: object[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let w = -26; w <= 26; w++) {
    const weekDate = new Date(today.getTime() + w * 7 * 24 * 3600 * 1000);
    const dayOfWeek = weekDate.getDay();
    const monday = new Date(weekDate);
    monday.setDate(weekDate.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    for (const a of availabilities) {
      const offset = a.day_of_week === 0 ? 6 : a.day_of_week - 1;
      const date = new Date(monday.getTime() + offset * 24 * 3600 * 1000);
      const dateStr = format(date, "yyyy-MM-dd");
      events.push({
        start: localTimeToZDT(dateStr, a.start_time),
        end: localTimeToZDT(dateStr, a.end_time),
        style: {
          background: "oklch(0.715 0.098 78 / 0.1)",
          borderLeft: "3px solid oklch(0.715 0.098 78 / 0.5)",
        },
      });
    }
  }
  return events;
}

function BarberCalendarInner({
  barberId,
  availabilities,
  onAvailabilityChange,
}: {
  barberId: string;
  availabilities: Availability[];
  onAvailabilityChange: (next: Availability[]) => void;
}) {
  const { resolvedTheme } = useTheme();
  const calendarRef = useRef<any>(null);
  const rangeRef = useRef<string>(currentMondayStr());
  const availRef = useRef(availabilities);

  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [availDialog, setAvailDialog] = useState<{
    dayOfWeek: number;
    existing?: Availability;
  } | null>(null);
  const [availForm, setAvailForm] = useState({ start: "09:00", end: "18:00" });
  const [isPending, startTransition] = useTransition();

  const backgroundEvents = useMemo(
    () => buildBackgroundEvents(availabilities),
    [availabilities],
  );

  useEffect(() => {
    availRef.current = availabilities;
  }, [availabilities]);

  async function loadBookings() {
    if (!calendarRef.current) return;
    const data = await getWeekBookings(rangeRef.current, barberId);
    calendarRef.current.events.set(
      (data ?? []).map((b) =>
        bookingToEvent(
          b as unknown as Booking,
          b.status in CALENDARS ? b.status : "confirmed",
        ),
      ),
    );
  }

  const calendarApp = useNextCalendarApp({
    views: [createViewWeek(), createViewDay()],
    locale: "fr-FR",
    firstDayOfWeek: 1,
    weekOptions: { nDays: 6 },
    timezone: "Europe/Paris",
    backgroundEvents: backgroundEvents as any,
    calendars: CALENDARS,
    dayBoundaries: { start: "09:00", end: "20:00" },
    callbacks: {
      onRangeUpdate: (range: any) => {
        rangeRef.current = range.start.toPlainDate().toString();
        loadBookings();
      },
      onEventClick: (event: any) => {
        if (event._booking) setSelectedBooking(event._booking as Booking);
      },
      onClickDateTime: (dateTime: any) => {
        const jsDow = dateTime.dayOfWeek === 7 ? 0 : dateTime.dayOfWeek;
        const existing = availRef.current.find((a) => a.day_of_week === jsDow);
        setAvailDialog({ dayOfWeek: jsDow, existing });
        setAvailForm({
          start: existing?.start_time?.slice(0, 5) ?? "09:00",
          end: existing?.end_time?.slice(0, 5) ?? "18:00",
        });
      },
    },
  });

  useEffect(() => {
    calendarRef.current = calendarApp;
    if (!calendarApp) return;
    loadBookings();
  }, [calendarApp]); // eslint-disable-line react-hooks/exhaustive-deps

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

    const observer = new MutationObserver(applyTheme);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [resolvedTheme]);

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

  function handleAvailSave() {
    if (!availDialog) return;
    startTransition(async () => {
      await upsertAvailability({
        barberId,
        dayOfWeek: availDialog.dayOfWeek,
        startTime: availForm.start,
        endTime: availForm.end,
        id: availDialog.existing?.id,
      });
      toast.success("Disponibilité enregistrée");
      const updated = availDialog.existing
        ? availRef.current.map((a) =>
            a.id === availDialog.existing!.id
              ? { ...a, start_time: availForm.start, end_time: availForm.end }
              : a,
          )
        : [
            ...availRef.current,
            {
              id: crypto.randomUUID(),
              day_of_week: availDialog.dayOfWeek,
              start_time: availForm.start,
              end_time: availForm.end,
            },
          ];
      onAvailabilityChange(updated);
      setAvailDialog(null);
    });
  }

  function handleAvailDelete() {
    if (!availDialog?.existing) return;
    startTransition(async () => {
      await deleteAvailability(availDialog.existing!.id);
      toast.success("Disponibilité supprimée");
      onAvailabilityChange(
        availRef.current.filter((a) => a.id !== availDialog.existing!.id),
      );
      setAvailDialog(null);
    });
  }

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

  return (
    <>
      <ScheduleXCalendar calendarApp={calendarApp} />

      {selectedBooking && (
        <BookingModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onAction={handleBookingAction}
          isPending={isPending}
        />
      )}

      {availDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "oklch(0.165 0.005 85 / 0.5)" }}
          onClick={() => setAvailDialog(null)}
        >
          <div
            className="w-full max-w-xs"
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
                {availDialog.existing ? "Modifier" : "Ajouter"} —{" "}
                {DAYS_FR[availDialog.dayOfWeek]}
              </p>
              <button
                onClick={() => setAvailDialog(null)}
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
            <div className="gold-rule mb-5" />

            <div className="space-y-3 mb-5">
              {[
                { label: "De", key: "start" as const, value: availForm.start },
                { label: "À", key: "end" as const, value: availForm.end },
              ].map(({ label, key, value }) => (
                <div key={key}>
                  <label
                    className="block font-sans text-xs tracking-widest uppercase mb-1"
                    style={{ color: "var(--muted-foreground)" }}
                  >
                    {label}
                  </label>
                  <input
                    type="time"
                    value={value}
                    onChange={(e) =>
                      setAvailForm((f) => ({ ...f, [key]: e.target.value }))
                    }
                    style={INPUT_STYLE}
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                className="flex-1 font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-90 disabled:opacity-40"
                onClick={handleAvailSave}
                disabled={isPending}
                style={{
                  padding: "0.625rem",
                  background: "var(--primary)",
                  color: "var(--primary-foreground)",
                  borderRadius: "2px",
                  border: "none",
                }}
              >
                {availDialog.existing ? "Enregistrer" : "Ajouter"}
              </button>
              {availDialog.existing && (
                <button
                  className="font-sans text-xs tracking-widest uppercase transition-opacity hover:opacity-80 disabled:opacity-40"
                  onClick={handleAvailDelete}
                  disabled={isPending}
                  style={{
                    padding: "0.625rem 0.875rem",
                    background: "oklch(0.95 0.04 25)",
                    border: "1px solid oklch(0.577 0.245 27.325)",
                    borderRadius: "2px",
                    color: "oklch(0.577 0.245 27.325)",
                  }}
                >
                  Supprimer
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function BarberCalendar({
  barberId,
  availabilities: initialAvailabilities,
}: Props) {
  const [availabilities, setAvailabilities] = useState(initialAvailabilities);
  const [calendarKey, setCalendarKey] = useState(0);

  function handleAvailabilityChange(next: Availability[]) {
    setAvailabilities(next);
    setCalendarKey((k) => k + 1);
  }

  return (
    <BarberCalendarInner
      key={calendarKey}
      barberId={barberId}
      availabilities={availabilities}
      onAvailabilityChange={handleAvailabilityChange}
    />
  );
}

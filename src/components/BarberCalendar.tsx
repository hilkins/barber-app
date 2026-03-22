"use client";

import "temporal-polyfill/global"; // sets globalThis.Temporal for schedule-x
import { Temporal } from "temporal-polyfill";
import { useEffect, useRef, useState, useTransition, useMemo } from "react";
import { useNextCalendarApp, ScheduleXCalendar } from "@schedule-x/react";
import { createViewWeek, createViewDay } from "@schedule-x/calendar";
import "@schedule-x/theme-default/dist/index.css";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import {
  getWeekBookings,
  cancelBooking,
  completeBooking,
  triggerNoShow,
} from "@/actions/booking";
import { upsertAvailability, deleteAvailability } from "@/actions/availability";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Availability {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

type Booking = {
  id: string;
  start_at: string;
  end_at: string;
  status: string;
  guest_email: string | null;
  barber_id: string;
  users: { full_name: string | null; email: string } | null;
  barbers: { id: string; users: { full_name: string | null } | null } | null;
  services: { name: string; price_cents: number } | null;
};

interface Props {
  barberId: string;
  availabilities: Availability[];
}

const STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmé",
  completed: "Terminé",
  no_show: "No-show",
  no_show_failed: "No-show (échec)",
};

const CALENDARS = {
  confirmed: {
    colorName: "confirmed",
    lightColors: {
      main: "#3b82f6",
      container: "#dbeafe",
      onContainer: "#1e40af",
    },
  },
  completed: {
    colorName: "completed",
    lightColors: {
      main: "#6b7280",
      container: "#f3f4f6",
      onContainer: "#374151",
    },
  },
  no_show: {
    colorName: "no_show",
    lightColors: {
      main: "#ef4444",
      container: "#fee2e2",
      onContainer: "#991b1b",
    },
  },
  no_show_failed: {
    colorName: "no_show_failed",
    lightColors: {
      main: "#ef4444",
      container: "#fee2e2",
      onContainer: "#991b1b",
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

function isoToZDT(isoStr: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(
    new Date(isoStr).getTime(),
  ).toZonedDateTimeISO("Europe/Paris");
}

function clientName(b: Booking) {
  return b.users?.full_name ?? b.users?.email ?? b.guest_email ?? "Client";
}

const STATUS_ICON: Record<string, string> = {
  completed: "✓ ",
  no_show: "✕ ",
  no_show_failed: "⚠ ",
};

function bookingToEvent(b: Booking) {
  const icon = STATUS_ICON[b.status] ?? "";
  const label = b.services?.name
    ? `${clientName(b)} — ${b.services.name}`
    : clientName(b);
  return {
    id: b.id,
    start: isoToZDT(b.start_at),
    end: isoToZDT(b.end_at),
    title: icon + label,
    calendarId: (b.status in CALENDARS
      ? b.status
      : "confirmed") as keyof typeof CALENDARS,
    _booking: b,
  };
}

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
        start: Temporal.ZonedDateTime.from(
          `${dateStr}T${a.start_time}[Europe/Paris]`,
        ),
        end: Temporal.ZonedDateTime.from(
          `${dateStr}T${a.end_time}[Europe/Paris]`,
        ),
        style: {
          background: "rgba(34,197,94,0.12)",
          borderLeft: "3px solid rgba(34,197,94,0.5)",
        },
      });
    }
  }
  return events;
}

function currentMondayStr(): string {
  const today = new Date();
  const dow = today.getDay(); // 0=Sun
  const daysToMonday = dow === 0 ? 6 : dow - 1;
  const monday = new Date(today);
  monday.setDate(today.getDate() - daysToMonday);
  return format(monday, "yyyy-MM-dd");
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
      (data ?? []).map((b) => bookingToEvent(b as unknown as Booking)),
    );
  }

  const calendarApp = useNextCalendarApp({
    views: [createViewWeek(), createViewDay()],
    locale: "fr-FR",
    firstDayOfWeek: 1,
    weekOptions: { nDays: 6 },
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
      onClickDateTime: (dateTime: Temporal.ZonedDateTime) => {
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

  return (
    <>
      <ScheduleXCalendar calendarApp={calendarApp} />

      {selectedBooking && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-lg">
                  {clientName(selectedBooking)}
                </div>
                <div className="text-sm text-gray-400">
                  {selectedBooking.users?.email ??
                    selectedBooking.guest_email ??
                    ""}
                </div>
              </div>
              <button
                onClick={() => setSelectedBooking(null)}
                className="text-gray-300 hover:text-gray-500 text-2xl leading-none mt-0.5"
              >
                ×
              </button>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-gray-400">Prestation</dt>
              <dd className="font-medium">
                {selectedBooking.services?.name ?? "—"}
              </dd>
              <dt className="text-gray-400">Horaire</dt>
              <dd className="font-medium">
                {format(new Date(selectedBooking.start_at), "HH:mm")} –{" "}
                {format(new Date(selectedBooking.end_at), "HH:mm")}
                {" · "}
                {format(new Date(selectedBooking.start_at), "d MMMM", {
                  locale: fr,
                })}
              </dd>
              {selectedBooking.services?.price_cents != null && (
                <>
                  <dt className="text-gray-400">Prix</dt>
                  <dd className="font-medium">
                    {(selectedBooking.services.price_cents / 100).toFixed(2)} €
                  </dd>
                </>
              )}
              <dt className="text-gray-400">Statut</dt>
              <dd className="font-medium">
                {STATUS_LABELS[selectedBooking.status] ??
                  selectedBooking.status}
              </dd>
            </dl>

            {selectedBooking.status === "confirmed" && (
              <div className="flex flex-wrap gap-2 pt-2 border-t">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-green-700 border-green-200 hover:border-green-400"
                  disabled={isPending}
                  onClick={() =>
                    handleBookingAction(
                      () => completeBooking(selectedBooking.id),
                      "Rendez-vous terminé",
                    )
                  }
                >
                  Terminé
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-orange-700 border-orange-200 hover:border-orange-400"
                  disabled={isPending}
                  onClick={() =>
                    handleBookingAction(
                      () => triggerNoShow(selectedBooking.id),
                      "No-show enregistré",
                    )
                  }
                >
                  No-show
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-600 border-red-200 hover:border-red-300"
                  disabled={isPending}
                  onClick={() =>
                    handleBookingAction(
                      () => cancelBooking(selectedBooking.id),
                      "Rendez-vous annulé",
                    )
                  }
                >
                  Annuler
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {availDialog && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4"
          onClick={() => setAvailDialog(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-xs p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">
                {availDialog.existing ? "Modifier" : "Ajouter"} —{" "}
                {DAYS_FR[availDialog.dayOfWeek]}
              </h3>
              <button
                onClick={() => setAvailDialog(null)}
                className="text-gray-300 hover:text-gray-500 text-2xl leading-none"
              >
                ×
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <Label>De</Label>
                <Input
                  type="time"
                  value={availForm.start}
                  onChange={(e) =>
                    setAvailForm((f) => ({ ...f, start: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label>À</Label>
                <Input
                  type="time"
                  value={availForm.end}
                  onChange={(e) =>
                    setAvailForm((f) => ({ ...f, end: e.target.value }))
                  }
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                className="flex-1"
                onClick={handleAvailSave}
                disabled={isPending}
              >
                {availDialog.existing ? "Enregistrer" : "Ajouter"}
              </Button>
              {availDialog.existing && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={handleAvailDelete}
                  disabled={isPending}
                >
                  Supprimer
                </Button>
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

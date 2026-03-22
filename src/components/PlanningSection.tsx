"use client";

import "temporal-polyfill/global";
import { Temporal } from "temporal-polyfill";
import { useEffect, useRef, useState, useTransition } from "react";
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
import { createAdminBooking } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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

const STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmé",
  completed: "Terminé",
  no_show: "No-show",
  no_show_failed: "No-show (échec)",
};

const BARBER_PALETTE = [
  { main: "#3b82f6", container: "#dbeafe", onContainer: "#1e40af" },
  { main: "#8b5cf6", container: "#ede9fe", onContainer: "#5b21b6" },
  { main: "#10b981", container: "#d1fae5", onContainer: "#065f46" },
  { main: "#f59e0b", container: "#fef3c7", onContainer: "#92400e" },
  { main: "#f43f5e", container: "#ffe4e6", onContainer: "#9f1239" },
  { main: "#06b6d4", container: "#cffafe", onContainer: "#155e75" },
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

function currentMondayStr(): string {
  const today = new Date();
  const dow = today.getDay();
  const daysToMonday = dow === 0 ? 6 : dow - 1;
  const monday = new Date(today);
  monday.setDate(today.getDate() - daysToMonday);
  return format(monday, "yyyy-MM-dd");
}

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
    calendarId: b.barber_id,
    _booking: b,
  };
}

export default function PlanningSection({
  barbers = [],
  services = [],
}: Props) {
  const [filterBarberId, setFilterBarberId] = useState("");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [newSlot, setNewSlot] = useState<{
    date: string;
    time: string;
  } | null>(null);
  const [newForm, setNewForm] = useState({
    barberId: "",
    serviceId: "",
    clientEmail: "",
  });
  const [isPending, startTransition] = useTransition();

  const calendarRef = useRef<any>(null);
  const rangeRef = useRef<string>(currentMondayStr());
  const filterRef = useRef(filterBarberId);
  filterRef.current = filterBarberId; // keep in sync with state on every render

  const calendarsConfig = Object.fromEntries(
    barbers.map((b, i) => [
      b.id,
      {
        colorName: b.id,
        lightColors: BARBER_PALETTE[i % BARBER_PALETTE.length],
      },
    ]),
  );

  async function loadBookings() {
    if (!calendarRef.current) return;
    const data = await getWeekBookings(
      rangeRef.current,
      filterRef.current || undefined,
    );
    calendarRef.current.events.set(
      (data ?? []).map((b) => bookingToEvent(b as unknown as Booking)),
    );
  }

  const calendarApp = useNextCalendarApp({
    views: [createViewWeek(), createViewDay()],
    locale: "fr-FR",
    firstDayOfWeek: 1,
    weekOptions: { nDays: 6 },
    calendars: calendarsConfig,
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
        const date = dateTime.toPlainDate().toString();
        const h = String(dateTime.hour).padStart(2, "0");
        const m = String(Math.floor(dateTime.minute / 15) * 15).padStart(
          2,
          "0",
        );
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
      }
    });
  }

  return (
    <div>
      {barbers.length > 1 && (
        <div className="flex flex-wrap items-center gap-3 mb-4">
          {barbers.map((b, i) => (
            <span
              key={b.id}
              className="flex items-center gap-1.5 text-xs text-gray-600"
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  background: BARBER_PALETTE[i % BARBER_PALETTE.length].main,
                }}
              />
              {b.name}
            </span>
          ))}
          <select
            className="ml-auto rounded-md border border-input px-3 py-1.5 text-sm"
            value={filterBarberId}
            onChange={(e) => {
              setFilterBarberId(e.target.value);
              filterRef.current = e.target.value;
              loadBookings();
            }}
          >
            <option value="">Tous les coiffeurs</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}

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

              <dt className="text-gray-400">Coiffeur</dt>
              <dd className="font-medium">
                {(selectedBooking.barbers as any)?.users?.full_name ?? "—"}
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

      {newSlot && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4"
          onClick={() => setNewSlot(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Nouveau rendez-vous</h3>
              <button
                onClick={() => setNewSlot(null)}
                className="text-gray-300 hover:text-gray-500 text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <div className="text-sm text-gray-500">
              {format(new Date(newSlot.date), "d MMMM yyyy", { locale: fr })} à{" "}
              {newSlot.time}
            </div>

            <div className="space-y-3">
              {barbers.length > 0 && (
                <div>
                  <Label>Coiffeur</Label>
                  <select
                    className="w-full rounded-md border border-input px-3 py-2 text-sm"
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
                <Label>Prestation</Label>
                <select
                  className="w-full rounded-md border border-input px-3 py-2 text-sm"
                  value={newForm.serviceId}
                  onChange={(e) =>
                    setNewForm((f) => ({ ...f, serviceId: e.target.value }))
                  }
                >
                  <option value="">Choisir une prestation</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.duration_min} min)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label>Email client</Label>
                <Input
                  type="email"
                  placeholder="client@example.com"
                  value={newForm.clientEmail}
                  onChange={(e) =>
                    setNewForm((f) => ({ ...f, clientEmail: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="pt-1">
              <Button
                className="w-full"
                disabled={
                  isPending ||
                  !newForm.barberId ||
                  !newForm.serviceId ||
                  !newForm.clientEmail
                }
                onClick={handleCreateBooking}
              >
                Créer le rendez-vous
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

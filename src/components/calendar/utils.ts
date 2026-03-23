import "temporal-polyfill/global";
import { Temporal } from "temporal-polyfill";
import { format } from "date-fns";
import type { Booking } from "./types";

export const STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmé",
  completed: "Terminé",
  no_show: "No-show",
  no_show_failed: "No-show (échec)",
};

export const STATUS_ICON: Record<string, string> = {
  completed: "✓ ",
  no_show: "✕ ",
  no_show_failed: "⚠ ",
};

export function clientName(b: Booking): string {
  return b.users?.full_name ?? b.users?.email ?? b.guest_email ?? "Client";
}

export function isoToZDT(isoStr: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(
    new Date(isoStr).getTime(),
  ).toZonedDateTimeISO("Europe/Paris");
}

export function currentMondayStr(): string {
  const today = new Date();
  const dow = today.getDay();
  const daysToMonday = dow === 0 ? 6 : dow - 1;
  const monday = new Date(today);
  monday.setDate(today.getDate() - daysToMonday);
  return format(monday, "yyyy-MM-dd");
}

/** Converts a local date+time string to a Paris-timezone ZonedDateTime without ambiguity. */
export function localTimeToZDT(
  dateStr: string,
  timeStr: string,
): Temporal.ZonedDateTime {
  return Temporal.ZonedDateTime.from(`${dateStr}T${timeStr}[Europe/Paris]`);
}

export function bookingToEvent(b: Booking, calendarId: string) {
  const icon = STATUS_ICON[b.status] ?? "";
  const name = clientName(b);
  const title = b.services?.name
    ? `${icon}${name}\n${b.services.name}`
    : `${icon}${name}`;
  return {
    id: b.id,
    start: isoToZDT(b.start_at),
    end: isoToZDT(b.end_at),
    title,
    calendarId,
    _booking: b,
  };
}

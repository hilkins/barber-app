import { parseISO, isBefore } from "date-fns";
import { Temporal } from "temporal-polyfill";

const SALON_TZ = "Europe/Paris";

interface Availability {
  day_of_week: number;
  start_time: string;
  end_time: string;
}
interface AvailabilityException {
  date: string;
  unavailable_all_day: boolean;
  start_time?: string | null;
  end_time?: string | null;
}
interface ExistingBooking {
  start_at: string;
  end_at: string;
}
export interface Slot {
  start: string;
  startISO: string;
  endISO: string;
}

interface Options {
  availabilities: Availability[];
  exceptions: AvailabilityException[];
  existingBookings: ExistingBooking[];
  serviceDurationMin: number;
  date: Date;
}

function timeToMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToDisplay(minutes: number) {
  const h = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const m = (minutes % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

export function generateSlots({
  availabilities,
  exceptions,
  existingBookings,
  serviceDurationMin,
  date,
}: Options): Slot[] {
  // Use UTC day/date to avoid timezone shifts when date is created from ISO string (midnight UTC)
  const dayOfWeek = date.getUTCDay();
  const dateStr = date.toISOString().substring(0, 10);
  const exception = exceptions.find((e) => e.date === dateStr);
  if (exception?.unavailable_all_day) return [];
  const avail = availabilities.find((a) => a.day_of_week === dayOfWeek);
  if (!avail) return [];
  const startTime = exception?.start_time ?? avail.start_time;
  const endTime = exception?.end_time ?? avail.end_time;
  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  // Base timestamp: midnight in the salon's timezone (Europe/Paris).
  // Using Temporal ensures this is always correct regardless of server timezone.
  const baseMs =
    Temporal.PlainDate.from(dateStr).toZonedDateTime(
      SALON_TZ,
    ).epochMilliseconds;
  const slots: Slot[] = [];
  const now = new Date();
  const STEP = 15; // slot grid granularity in minutes
  for (let cur = startMin; cur + serviceDurationMin <= endMin; cur += STEP) {
    const slotStart = new Date(baseMs + cur * 60 * 1000);
    if (!isBefore(now, slotStart)) continue; // skip past slots
    const slotEnd = new Date(baseMs + (cur + serviceDurationMin) * 60 * 1000);
    const hasConflict = existingBookings.some((b) => {
      const bStart = parseISO(b.start_at);
      const bEnd = parseISO(b.end_at);
      return isBefore(slotStart, bEnd) && isBefore(bStart, slotEnd);
    });
    if (!hasConflict)
      slots.push({
        start: minutesToDisplay(cur),
        startISO: slotStart.toISOString(),
        endISO: slotEnd.toISOString(),
      });
  }
  return slots;
}

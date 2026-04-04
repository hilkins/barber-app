"use server";

import { createAdminClient } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/session";
import {
  subDays,
  subYears,
  format,
  parseISO,
  getDay,
  eachDayOfInterval,
} from "date-fns";
import { fr } from "date-fns/locale";

export type Period = "7d" | "30d" | "90d" | "1y" | "all";

export interface StatsData {
  totalBookings: number;
  noShowRate: number;
  cancellationRate: number;
  newClients: number;
  bookingsOverTime: { label: string; count: number }[];
  bookingsByDayOfWeek: { label: string; count: number }[];
  statusDistribution: { name: string; value: number }[];
  topServices: {
    name: string;
    category: string;
    count: number;
    completed: number;
    confirmed: number;
    pending: number;
    cancelled: number;
    noShow: number;
    revenue: number;
  }[];
  barberStats: {
    name: string;
    bookings: number;
    noShows: number;
    revenue: number;
  }[];
  clientRetention: { oneTime: number; recurring: number };
  occupancyRate: number | null;
  avgDaysBetweenVisits: number | null;
}

const DAY_LABELS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];

export async function getStatsData(period: Period): Promise<StatsData> {
  await requireRole("owner");
  const admin = createAdminClient();

  const now = new Date();
  let since: Date | null = null;

  switch (period) {
    case "7d":
      since = subDays(now, 7);
      break;
    case "30d":
      since = subDays(now, 30);
      break;
    case "90d":
      since = subDays(now, 90);
      break;
    case "1y":
      since = subYears(now, 1);
      break;
    case "all":
      since = null;
      break;
  }

  // Main bookings query for the period
  let q = admin
    .from("bookings")
    .select(
      "id, status, start_at, end_at, client_id, services(name, category, price_cents), barbers(users(full_name))",
    )
    .order("start_at");
  if (since) q = q.gte("start_at", since.toISOString());
  const { data: bookings } = await q;

  // New clients in period
  let cq = admin
    .from("users")
    .select("*", { count: "exact", head: true })
    .not("roles", "cs", '{"barber"}')
    .not("roles", "cs", '{"owner"}');
  if (since) cq = cq.gte("created_at", since.toISOString());
  const { count: newClients } = await cq;

  // All-time completed bookings per client (for retention + avg gap, independent of period)
  const { data: allCompleted } = await admin
    .from("bookings")
    .select("client_id, start_at")
    .eq("status", "completed")
    .not("client_id", "is", null)
    .order("start_at");

  // Availabilities + exceptions for occupancy rate
  const [{ data: availabilities }, { data: exceptions }] = await Promise.all([
    admin
      .from("availabilities")
      .select("barber_id, day_of_week, start_time, end_time"),
    admin
      .from("availability_exceptions")
      .select("barber_id, date")
      .eq("unavailable_all_day", true),
  ]);

  const all = bookings ?? [];
  const total = all.length;
  const noShows = all.filter(
    (b) => b.status === "no_show" || b.status === "no_show_failed",
  ).length;
  const cancelled = all.filter((b) => b.status === "cancelled").length;

  // --- Bookings over time ---
  const bookingsOverTime = buildTimeSeries(all, period, now);

  // --- Bookings by day of week ---
  const dowMap = new Array(7).fill(0);
  for (const b of all) {
    const dow = getDay(parseISO(b.start_at));
    dowMap[dow]++;
  }
  // Mon–Sun order (skip Sunday at index 0, wrap to end)
  const bookingsByDayOfWeek = [1, 2, 3, 4, 5, 6, 0].map((i) => ({
    label: DAY_LABELS[i],
    count: dowMap[i],
  }));

  // --- Status distribution ---
  const statusMap: Record<string, number> = {};
  for (const b of all) {
    statusMap[b.status] = (statusMap[b.status] ?? 0) + 1;
  }
  const STATUS_LABELS: Record<string, string> = {
    completed: "Effectué",
    confirmed: "Confirmé",
    pending: "En attente",
    cancelled: "Annulé",
    no_show: "No-show",
    no_show_failed: "No-show (échec)",
  };
  const statusDistribution = Object.entries(statusMap)
    .map(([status, value]) => ({
      name: STATUS_LABELS[status] ?? status,
      value,
    }))
    .sort((a, b) => b.value - a.value);

  // --- Top services ---
  const serviceMap = new Map<
    string,
    {
      name: string;
      category: string;
      count: number;
      completed: number;
      confirmed: number;
      pending: number;
      cancelled: number;
      noShow: number;
      revenue: number;
    }
  >();
  for (const b of all) {
    const svc = (b as any).services;
    if (!svc) continue;
    const key = svc.name;
    const existing = serviceMap.get(key) ?? {
      name: svc.name,
      category: svc.category ?? "—",
      count: 0,
      completed: 0,
      confirmed: 0,
      pending: 0,
      cancelled: 0,
      noShow: 0,
      revenue: 0,
    };
    existing.count++;
    if (b.status === "completed") {
      existing.completed++;
      existing.revenue += svc.price_cents ?? 0;
    } else if (b.status === "confirmed") existing.confirmed++;
    else if (b.status === "pending") existing.pending++;
    else if (b.status === "cancelled") existing.cancelled++;
    else if (b.status === "no_show" || b.status === "no_show_failed")
      existing.noShow++;
    serviceMap.set(key, existing);
  }
  const topServices = Array.from(serviceMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // --- Per-barber stats ---
  const barberMap = new Map<
    string,
    { name: string; bookings: number; noShows: number; revenue: number }
  >();
  for (const b of all) {
    const barber = (b as any).barbers;
    const name: string =
      barber?.users?.full_name ?? barber?.users?.email ?? "Inconnu";
    const existing = barberMap.get(name) ?? {
      name,
      bookings: 0,
      noShows: 0,
      revenue: 0,
    };
    existing.bookings++;
    if (b.status === "no_show" || b.status === "no_show_failed")
      existing.noShows++;
    if (b.status === "completed")
      existing.revenue += (b as any).services?.price_cents ?? 0;
    barberMap.set(name, existing);
  }
  const barberStats = Array.from(barberMap.values()).sort(
    (a, b) => b.bookings - a.bookings,
  );

  // --- Client retention + avg gap between visits (all-time, one pass) ---
  // Collect unique visit DATES per client (a client with two bookings on the
  // same day counts as a single visit — e.g. different barbers same day).
  // allCompleted is sorted by start_at asc, so per-client dates are in order.
  const visitDaysByClient = new Map<string, number[]>();
  for (const b of allCompleted ?? []) {
    if (!b.client_id) continue;
    const dayTs = new Date(b.start_at.slice(0, 10)).getTime();
    const arr = visitDaysByClient.get(b.client_id) ?? [];
    if (arr.length === 0 || arr[arr.length - 1] !== dayTs) {
      arr.push(dayTs);
    }
    visitDaysByClient.set(b.client_id, arr);
  }
  let oneTime = 0;
  let recurring = 0;
  const gaps: number[] = [];
  for (const days of visitDaysByClient.values()) {
    if (days.length === 1) {
      oneTime++;
      continue;
    }
    recurring++;
    for (let i = 1; i < days.length; i++) {
      gaps.push((days[i] - days[i - 1]) / (1000 * 60 * 60 * 24));
    }
  }
  const avgDaysBetweenVisits: number | null =
    gaps.length > 0
      ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length)
      : null;

  // --- Occupancy rate ---
  let occupancyRate: number | null = null;
  if (availabilities && availabilities.length > 0) {
    const periodStart =
      since ?? (all.length > 0 ? parseISO(all[0].start_at) : subDays(now, 30));
    const days = eachDayOfInterval({ start: periodStart, end: now });
    const exceptionSet = new Set(
      (exceptions ?? []).map((e) => `${e.barber_id}__${e.date}`),
    );
    let totalAvailableMinutes = 0;
    for (const day of days) {
      const dow = getDay(day);
      const dateStr = format(day, "yyyy-MM-dd");
      for (const avail of availabilities) {
        if (avail.day_of_week !== dow) continue;
        if (exceptionSet.has(`${avail.barber_id}__${dateStr}`)) continue;
        const [sh, sm] = avail.start_time.split(":").map(Number);
        const [eh, em] = avail.end_time.split(":").map(Number);
        totalAvailableMinutes += eh * 60 + em - (sh * 60 + sm);
      }
    }
    let bookedMinutes = 0;
    for (const b of all) {
      if (b.status === "cancelled") continue;
      bookedMinutes +=
        (new Date(b.end_at).getTime() - new Date(b.start_at).getTime()) / 60000;
    }
    occupancyRate =
      totalAvailableMinutes > 0
        ? Math.round((bookedMinutes / totalAvailableMinutes) * 100)
        : null;
  }

  return {
    totalBookings: total,
    noShowRate: total > 0 ? Math.round((noShows / total) * 100) : 0,
    cancellationRate: total > 0 ? Math.round((cancelled / total) * 100) : 0,
    newClients: newClients ?? 0,
    bookingsOverTime,
    bookingsByDayOfWeek,
    statusDistribution,
    topServices,
    barberStats,
    clientRetention: { oneTime, recurring },
    occupancyRate,
    avgDaysBetweenVisits,
  };
}

function buildTimeSeries(
  bookings: any[],
  period: Period,
  now: Date,
): { label: string; count: number }[] {
  if (period === "7d" || period === "30d") {
    const days = period === "7d" ? 7 : 30;
    const map = new Map<string, number>();
    for (let i = days - 1; i >= 0; i--) {
      const d = subDays(now, i);
      map.set(format(d, "yyyy-MM-dd"), 0);
    }
    for (const b of bookings) {
      const key = b.start_at.slice(0, 10);
      if (map.has(key)) map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([key, count]) => ({
      label: format(parseISO(key), period === "7d" ? "EEE d" : "d MMM", {
        locale: fr,
      }),
      count,
    }));
  }

  if (period === "90d") {
    // Group by ISO week
    const map = new Map<string, { label: string; count: number }>();
    for (const b of bookings) {
      const d = parseISO(b.start_at);
      const weekKey = format(d, "yyyy-'W'II");
      const label = format(d, "'S'II", { locale: fr });
      const existing = map.get(weekKey) ?? { label, count: 0 };
      existing.count++;
      map.set(weekKey, existing);
    }
    return Array.from(map.values());
  }

  // 1y or all: group by month
  const map = new Map<string, { label: string; count: number }>();
  for (const b of bookings) {
    const d = parseISO(b.start_at);
    const key = format(d, "yyyy-MM");
    const label = format(d, "MMM yy", { locale: fr });
    const existing = map.get(key) ?? { label, count: 0 };
    existing.count++;
    map.set(key, existing);
  }
  return Array.from(map.values());
}

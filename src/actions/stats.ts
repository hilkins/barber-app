"use server";

import { createAdminClient } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/session";
import { subDays, subYears, format, parseISO, getDay } from "date-fns";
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
      "id, status, start_at, client_id, services(name, category, price_cents), barbers(users(full_name))",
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

  // All-time completed bookings per client (for retention, independent of period)
  const { data: allCompleted } = await admin
    .from("bookings")
    .select("client_id")
    .eq("status", "completed")
    .not("client_id", "is", null);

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

  // --- Client retention (all-time) ---
  const visitsByClient = new Map<string, number>();
  for (const b of allCompleted ?? []) {
    if (!b.client_id) continue;
    visitsByClient.set(b.client_id, (visitsByClient.get(b.client_id) ?? 0) + 1);
  }
  let oneTime = 0;
  let recurring = 0;
  for (const count of visitsByClient.values()) {
    if (count === 1) oneTime++;
    else recurring++;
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

"use client";

import { useState, useEffect, useTransition } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { getStatsData, type Period, type StatsData } from "@/actions/stats";

const PERIODS: { id: Period; label: string }[] = [
  { id: "7d", label: "7 jours" },
  { id: "30d", label: "30 jours" },
  { id: "90d", label: "3 mois" },
  { id: "1y", label: "1 an" },
  { id: "all", label: "Tout" },
];

const STATUS_COLORS: Record<string, string> = {
  Effectué: "oklch(0.55 0.16 145)",
  Confirmé: "oklch(0.55 0.16 200)",
  "En attente": "oklch(0.72 0.15 85)",
  Annulé: "oklch(0.60 0.03 85)",
  "No-show": "oklch(0.55 0.20 25)",
  "No-show (échec)": "oklch(0.62 0.18 45)",
};

function fmtEur(cents: number) {
  return (cents / 100).toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });
}

function KpiCard({
  value,
  label,
  sub,
  highlight,
}: {
  value: string | number;
  label: string;
  sub?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className="p-6"
      style={{
        background: "var(--card)",
        border: `1px solid ${highlight ? "var(--gold)" : "var(--border)"}`,
        borderRadius: "2px",
      }}
    >
      <div
        className="font-serif font-light text-4xl mb-1"
        style={{ color: highlight ? "var(--gold)" : "var(--foreground)" }}
      >
        {value}
      </div>
      <div
        className="font-sans font-medium text-sm tracking-wide"
        style={{ color: "var(--foreground)" }}
      >
        {label}
      </div>
      {sub && (
        <div
          className="font-sans text-xs mt-0.5"
          style={{ color: "var(--muted-foreground)" }}
        >
          {sub}
        </div>
      )}
    </div>
  );
}

const chartTooltipStyle = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "2px",
  fontFamily: "var(--font-sans)",
  fontSize: "12px",
  color: "var(--foreground)",
  boxShadow: "none",
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2
      className="font-sans text-xs tracking-widest uppercase mb-4"
      style={{ color: "var(--muted-foreground)" }}
    >
      {children}
    </h2>
  );
}

export default function StatsSection() {
  const [period, setPeriod] = useState<Period>("30d");
  const [data, setData] = useState<StatsData | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    startTransition(async () => {
      const result = await getStatsData(period);
      setData(result);
    });
  }, [period]);

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h1
          className="font-serif font-light text-3xl"
          style={{ color: "var(--foreground)" }}
        >
          Statistiques
        </h1>

        {/* Period selector */}
        <div
          role="group"
          aria-label="Période"
          className="flex"
          style={{
            border: "1px solid var(--border)",
            borderRadius: "2px",
            overflow: "hidden",
          }}
        >
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              aria-pressed={period === p.id}
              className="font-sans text-xs tracking-widest uppercase px-3 py-1.5 transition-colors"
              style={{
                background:
                  period === p.id ? "var(--foreground)" : "var(--card)",
                color:
                  period === p.id
                    ? "var(--background)"
                    : "var(--muted-foreground)",
                borderRight: "1px solid var(--border)",
                cursor: "pointer",
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <div className="gold-rule mb-8" />

      {!data ? (
        <div
          className="h-64 flex items-center justify-center font-sans text-sm"
          style={{ color: "var(--muted-foreground)" }}
        >
          Chargement…
        </div>
      ) : (
        <div
          className="space-y-10"
          style={{ opacity: isPending ? 0.5 : 1, transition: "opacity 0.15s" }}
        >
          {/* KPI cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <KpiCard value={data.totalBookings} label="Réservations" />
            <KpiCard
              value={`${data.noShowRate}%`}
              label="Taux no-show"
              highlight={data.noShowRate > 10}
            />
            <KpiCard
              value={`${data.cancellationRate}%`}
              label="Taux d'annulation"
            />
            <KpiCard
              value={data.newClients}
              label="Nouveaux clients"
              sub="sur la période"
            />
            <KpiCard
              value={
                data.occupancyRate !== null ? `${data.occupancyRate}%` : "—"
              }
              label="Taux d'occupation"
              sub="temps réservé / dispo"
            />
            <KpiCard
              value={
                data.avgDaysBetweenVisits !== null
                  ? `${data.avgDaysBetweenVisits}j`
                  : "—"
              }
              label="Délai moy. entre visites"
              sub="clients récurrents"
            />
          </div>

          {/* Bookings over time */}
          <div
            className="p-6"
            style={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "2px",
            }}
          >
            <SectionTitle>Réservations dans le temps</SectionTitle>
            {data.bookingsOverTime.length === 0 ? (
              <p
                className="font-sans text-sm"
                style={{ color: "var(--muted-foreground)" }}
              >
                Aucune donnée pour cette période.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={data.bookingsOverTime}
                  barSize={period === "7d" ? 28 : period === "30d" ? 14 : 20}
                >
                  <XAxis
                    dataKey="label"
                    tick={{
                      fontFamily: "var(--font-sans)",
                      fontSize: 11,
                      fill: "var(--muted-foreground)",
                    }}
                    axisLine={false}
                    tickLine={false}
                    interval={period === "30d" ? 4 : 0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{
                      fontFamily: "var(--font-sans)",
                      fontSize: 11,
                      fill: "var(--muted-foreground)",
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={24}
                  />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    cursor={{ fill: "var(--muted)", opacity: 0.5 }}
                    formatter={(v: any) => [v, "Réservations"]}
                  />
                  <Bar
                    dataKey="count"
                    radius={[2, 2, 0, 0]}
                    fill="var(--foreground)"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Day of week + Status side by side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* By day of week */}
            <div
              className="p-6"
              style={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "2px",
              }}
            >
              <SectionTitle>Par jour de la semaine</SectionTitle>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={data.bookingsByDayOfWeek} barSize={28}>
                  <XAxis
                    dataKey="label"
                    tick={{
                      fontFamily: "var(--font-sans)",
                      fontSize: 11,
                      fill: "var(--muted-foreground)",
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis hide allowDecimals={false} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    cursor={{ fill: "var(--muted)", opacity: 0.5 }}
                    formatter={(v: any) => [v, "Réservations"]}
                  />
                  <Bar
                    dataKey="count"
                    radius={[2, 2, 0, 0]}
                    fill="oklch(0.72 0.15 85)"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Status distribution */}
            <div
              className="p-6"
              style={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "2px",
              }}
            >
              <SectionTitle>Répartition des statuts</SectionTitle>
              {data.statusDistribution.length === 0 ? (
                <p
                  className="font-sans text-sm"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Aucune donnée.
                </p>
              ) : (
                <div className="space-y-2">
                  {data.statusDistribution.map((s) => {
                    const pct =
                      data.totalBookings > 0
                        ? Math.round((s.value / data.totalBookings) * 100)
                        : 0;
                    return (
                      <div key={s.name} className="flex items-center gap-3">
                        <div
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            background:
                              STATUS_COLORS[s.name] ??
                              "var(--muted-foreground)",
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <div
                            className="flex justify-between font-sans text-xs mb-1"
                            style={{ color: "var(--foreground)" }}
                          >
                            <span>{s.name}</span>
                            <span style={{ color: "var(--muted-foreground)" }}>
                              {s.value} ({pct}%)
                            </span>
                          </div>
                          <div
                            style={{
                              height: "4px",
                              background: "var(--muted)",
                              borderRadius: "2px",
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: "100%",
                                background:
                                  STATUS_COLORS[s.name] ?? "var(--foreground)",
                                borderRadius: "2px",
                                transition: "width 0.3s",
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Top services */}
          <div
            className="p-6"
            style={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "2px",
            }}
          >
            <SectionTitle>Top prestations</SectionTitle>
            {data.topServices.length === 0 ? (
              <p
                className="font-sans text-sm"
                style={{ color: "var(--muted-foreground)" }}
              >
                Aucune donnée.
              </p>
            ) : (
              <div style={{ margin: "0 -24px -24px", overflow: "hidden" }}>
                <div
                  className="grid font-sans text-xs tracking-widest uppercase px-4 py-2"
                  style={{
                    gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr 1fr 1fr 1fr",
                    background: "var(--muted)",
                    color: "var(--muted-foreground)",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <span>Prestation</span>
                  <span>Catégorie</span>
                  <span className="text-right">Total</span>
                  <span
                    className="text-right"
                    style={{ color: "oklch(0.55 0.16 145)" }}
                  >
                    Effectué
                  </span>
                  <span
                    className="text-right"
                    style={{ color: "oklch(0.55 0.16 200)" }}
                  >
                    Confirmé
                  </span>
                  <span
                    className="text-right"
                    style={{ color: "oklch(0.55 0.20 25)" }}
                  >
                    No-show
                  </span>
                  <span className="text-right">Annulé</span>
                  <span className="text-right">CA</span>
                </div>
                {data.topServices.map((s, i) => (
                  <div
                    key={s.name}
                    className="grid px-4 py-2.5 font-sans text-sm items-center"
                    style={{
                      gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr 1fr 1fr 1fr",
                      borderTop: i > 0 ? "1px solid var(--border)" : undefined,
                      background: "var(--card)",
                    }}
                  >
                    <span style={{ color: "var(--foreground)" }}>{s.name}</span>
                    <span style={{ color: "var(--muted-foreground)" }}>
                      {s.category}
                    </span>
                    <span
                      className="text-right"
                      style={{ color: "var(--muted-foreground)" }}
                    >
                      {s.count}
                    </span>
                    <span
                      className="text-right font-medium"
                      style={{ color: "oklch(0.55 0.16 145)" }}
                    >
                      {s.completed}
                    </span>
                    <span
                      className="text-right"
                      style={{
                        color:
                          s.confirmed > 0
                            ? "oklch(0.55 0.16 200)"
                            : "var(--muted-foreground)",
                      }}
                    >
                      {s.confirmed}
                    </span>
                    <span
                      className="text-right"
                      style={{
                        color:
                          s.noShow > 0
                            ? "oklch(0.55 0.20 25)"
                            : "var(--muted-foreground)",
                      }}
                    >
                      {s.noShow}
                    </span>
                    <span
                      className="text-right"
                      style={{
                        color:
                          s.cancelled > 0
                            ? "var(--foreground)"
                            : "var(--muted-foreground)",
                      }}
                    >
                      {s.cancelled}
                    </span>
                    <span
                      className="text-right font-medium"
                      style={{ color: "var(--foreground)" }}
                    >
                      {fmtEur(s.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Barber stats + Client retention side by side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Per-barber */}
            <div
              className="p-6"
              style={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "2px",
              }}
            >
              <SectionTitle>Par coiffeur</SectionTitle>
              {data.barberStats.length === 0 ? (
                <p
                  className="font-sans text-sm"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Aucune donnée.
                </p>
              ) : (
                <div style={{ margin: "0 -24px -24px", overflow: "hidden" }}>
                  <div
                    className="grid font-sans text-xs tracking-widest uppercase px-4 py-2"
                    style={{
                      gridTemplateColumns: "2fr 1fr 1fr 1fr",
                      background: "var(--muted)",
                      color: "var(--muted-foreground)",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <span>Coiffeur</span>
                    <span className="text-right">RDV</span>
                    <span className="text-right">No-show</span>
                    <span className="text-right">CA</span>
                  </div>
                  {data.barberStats.map((b, i) => (
                    <div
                      key={b.name}
                      className="grid px-4 py-2.5 font-sans text-sm items-center"
                      style={{
                        gridTemplateColumns: "2fr 1fr 1fr 1fr",
                        borderTop:
                          i > 0 ? "1px solid var(--border)" : undefined,
                        background: "var(--card)",
                      }}
                    >
                      <span style={{ color: "var(--foreground)" }}>
                        {b.name}
                      </span>
                      <span
                        className="text-right"
                        style={{ color: "var(--foreground)" }}
                      >
                        {b.bookings}
                      </span>
                      <span
                        className="text-right"
                        style={{
                          color:
                            b.noShows > 0
                              ? "oklch(0.55 0.20 25)"
                              : "var(--muted-foreground)",
                        }}
                      >
                        {b.noShows}
                      </span>
                      <span
                        className="text-right font-medium"
                        style={{ color: "var(--foreground)" }}
                      >
                        {fmtEur(b.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Client retention */}
            <div
              className="p-6"
              style={{
                background: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "2px",
              }}
            >
              <SectionTitle>Fidélité clients (tout temps)</SectionTitle>
              <div className="space-y-4">
                {[
                  {
                    label: "Clients one-shot",
                    value: data.clientRetention.oneTime,
                    color: "oklch(0.72 0.15 85)",
                  },
                  {
                    label: "Clients réguliers (2+ visites)",
                    value: data.clientRetention.recurring,
                    color: "oklch(0.55 0.16 145)",
                  },
                ].map((item) => {
                  const total =
                    data.clientRetention.oneTime +
                    data.clientRetention.recurring;
                  const pct =
                    total > 0 ? Math.round((item.value / total) * 100) : 0;
                  return (
                    <div key={item.label}>
                      <div
                        className="flex justify-between font-sans text-sm mb-1.5"
                        style={{ color: "var(--foreground)" }}
                      >
                        <span>{item.label}</span>
                        <span className="font-medium">
                          {item.value}{" "}
                          <span
                            style={{
                              color: "var(--muted-foreground)",
                              fontWeight: 400,
                            }}
                          >
                            ({pct}%)
                          </span>
                        </span>
                      </div>
                      <div
                        style={{
                          height: "6px",
                          background: "var(--muted)",
                          borderRadius: "3px",
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: "100%",
                            background: item.color,
                            borderRadius: "3px",
                            transition: "width 0.3s",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
                <p
                  className="font-sans text-xs"
                  style={{ color: "var(--muted-foreground)" }}
                >
                  Sur l'ensemble des clients ayant au moins un RDV effectué.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

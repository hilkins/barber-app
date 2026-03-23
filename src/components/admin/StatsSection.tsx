type Stats = {
  totalBookings: number;
  totalClients: number;
  activeBarbers: number;
};

export default function StatsSection({ stats }: { stats: Stats }) {
  const metrics = [
    {
      value: stats.totalBookings,
      label: "Réservations",
      description: "Total toutes périodes",
    },
    {
      value: stats.totalClients,
      label: "Clients",
      description: "Comptes enregistrés",
    },
    {
      value: stats.activeBarbers,
      label: "Coiffeurs actifs",
      description: "Membres du staff",
    },
  ];

  return (
    <div>
      <h1
        className="font-serif font-light text-3xl mb-2"
        style={{ color: "var(--charcoal)" }}
      >
        Statistiques
      </h1>
      <div className="gold-rule mb-8" />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {metrics.map(({ value, label, description }) => (
          <div
            key={label}
            className="p-6"
            style={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "2px",
            }}
          >
            <div
              className="font-serif font-light text-5xl mb-1"
              style={{ color: "var(--charcoal)" }}
            >
              {value}
            </div>
            <div
              className="font-sans font-medium text-sm tracking-wide"
              style={{ color: "var(--foreground)" }}
            >
              {label}
            </div>
            <div
              className="font-sans text-xs mt-0.5"
              style={{ color: "var(--muted-foreground)" }}
            >
              {description}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

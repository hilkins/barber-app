import { createAdminClient } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/session";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";

const STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmé",
  completed: "Terminé",
  cancelled: "Annulé",
  no_show: "No-show",
};

const STATUS_STYLES: Record<string, { background: string; color: string }> = {
  pending: {
    background: "oklch(0.96 0.03 78)",
    color: "oklch(0.55 0.09 78)",
  },
  confirmed: {
    background: "oklch(0.95 0.04 150)",
    color: "oklch(0.42 0.1 150)",
  },
  completed: {
    background: "oklch(0.94 0.02 85)",
    color: "oklch(0.45 0.04 85)",
  },
  cancelled: {
    background: "oklch(0.95 0.01 85)",
    color: "oklch(0.5 0.02 85)",
  },
  no_show: {
    background: "oklch(0.95 0.04 25)",
    color: "oklch(0.45 0.1 25)",
  },
};

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("barber");
  const { id } = await params;
  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select(
      "*, users(full_name, email, phone), barbers(users(full_name)), services(name, price_cents)",
    )
    .eq("id", id)
    .single();

  if (!booking) return <div>Réservation introuvable</div>;

  const startAt = parseISO(booking.start_at);
  const statusStyle = STATUS_STYLES[booking.status] ?? STATUS_STYLES.pending;

  const rows = [
    {
      label: "Client",
      value: (booking.users as any)?.full_name ?? booking.guest_email ?? "—",
    },
    { label: "Prestation", value: (booking.services as any)?.name },
    {
      label: "Date",
      value: format(startAt, "d MMMM yyyy à HH:mm", { locale: fr }),
    },
  ];

  return (
    <div className="max-w-xl">
      <h1
        className="font-serif font-light text-3xl mb-1"
        style={{ color: "var(--charcoal)" }}
      >
        Détail de la réservation
      </h1>
      <div className="gold-rule mb-6" />

      <div
        className="rounded-sm overflow-hidden"
        style={{ border: "1px solid var(--border)" }}
      >
        {rows.map(({ label, value }, i) => (
          <div
            key={label}
            className="flex justify-between items-center px-5 py-3.5"
            style={{
              background: "var(--card)",
              borderBottom:
                i < rows.length - 1 ? "1px solid var(--border)" : "none",
            }}
          >
            <span
              className="font-sans text-xs tracking-widest uppercase"
              style={{ color: "var(--muted-foreground)" }}
            >
              {label}
            </span>
            <span
              className="font-sans font-medium text-sm"
              style={{ color: "var(--foreground)" }}
            >
              {value}
            </span>
          </div>
        ))}

        <div
          className="flex justify-between items-center px-5 py-3.5"
          style={{ background: "var(--card)" }}
        >
          <span
            className="font-sans text-xs tracking-widest uppercase"
            style={{ color: "var(--muted-foreground)" }}
          >
            Statut
          </span>
          <span
            className="font-sans text-xs font-medium tracking-wide uppercase px-2.5 py-1 rounded-sm"
            style={statusStyle}
          >
            {STATUS_LABELS[booking.status] ?? booking.status}
          </span>
        </div>

        {booking.cancellation_reason && (
          <div
            className="flex justify-between items-center px-5 py-3.5"
            style={{
              background: "var(--card)",
              borderTop: "1px solid var(--border)",
            }}
          >
            <span
              className="font-sans text-xs tracking-widest uppercase"
              style={{ color: "var(--muted-foreground)" }}
            >
              Motif annulation
            </span>
            <span
              className="font-sans font-medium text-sm"
              style={{ color: "var(--foreground)" }}
            >
              {booking.cancellation_reason}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

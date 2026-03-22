import { createAdminClient } from "@/lib/db/client";
import { requireRole } from "@/lib/auth/session";
import BarberCalendar from "@/components/BarberCalendarClient";

export default async function BarberDashboard() {
  const user = await requireRole("barber");
  const admin = createAdminClient();

  const { data: barber } = await admin
    .from("barbers")
    .select("id")
    .eq("user_id", user.id)
    .single();
  if (!barber) return <div>Profil coiffeur introuvable</div>;

  const { data: availabilities } = await admin
    .from("availabilities")
    .select("id, day_of_week, start_time, end_time")
    .eq("barber_id", barber.id)
    .order("day_of_week");

  return (
    <div>
      <h1
        className="font-serif font-light text-3xl mb-1"
        style={{ color: "var(--charcoal)" }}
      >
        Mon agenda
      </h1>
      <div className="gold-rule mb-4" />
      <p
        className="font-sans text-sm mb-6"
        style={{ color: "var(--muted-foreground)" }}
      >
        Cliquez sur un créneau vide pour gérer vos disponibilités. Cliquez sur
        un rendez-vous pour voir les détails.
      </p>
      <BarberCalendar
        barberId={barber.id}
        availabilities={(availabilities ?? []) as any}
      />
    </div>
  );
}

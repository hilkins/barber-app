import { createAdminClient } from "@/lib/db/client";
import { requireAuth } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import AdminTabs from "@/components/admin/AdminTabs";

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireAuth();
  const isOwner = user.roles.includes("owner");
  const isBarber = user.roles.includes("barber");
  if (!isOwner && !isBarber) redirect("/");

  const admin = createAdminClient();
  const { tab } = await searchParams;

  // Fetch barber record + availabilities for the Agenda tab
  let barberId: string | null = null;
  let barberAvailabilities: any[] = [];
  if (isBarber) {
    const { data: barber } = await admin
      .from("barbers")
      .select("id")
      .eq("user_id", user.id)
      .single();
    if (barber) {
      barberId = barber.id;
      const { data: avails } = await admin
        .from("availabilities")
        .select("id, day_of_week, start_time, end_time")
        .eq("barber_id", barber.id)
        .order("day_of_week");
      barberAvailabilities = avails ?? [];
    }
  }

  // Owner-only data
  let ownerData = null;
  if (isOwner) {
    const { data: salon } = await admin
      .from("salons")
      .select("id, name, address, phone, cancellation_window_hours")
      .limit(1)
      .single();
    const salonId = salon?.id ?? "";

    const [
      { count: totalBookings },
      { count: totalClients },
      { count: activeBarbers },
      { data: barbers },
      { data: allUsers },
      { data: services },
      { data: rewards },
    ] = await Promise.all([
      admin.from("bookings").select("*", { count: "exact", head: true }),
      admin.from("users").select("*", { count: "exact", head: true }),
      admin
        .from("barbers")
        .select("*", { count: "exact", head: true })
        .eq("is_active", true),
      admin
        .from("barbers")
        .select("id, bio, is_active, user_id, users(full_name, email)")
        .order("created_at"),
      admin.from("users").select("id, email, full_name"),
      admin
        .from("services")
        .select(
          "id, name, category, description, duration_min, price_cents, is_active",
        )
        .eq("salon_id", salonId)
        .order("category")
        .order("name"),
      admin
        .from("loyalty_rewards")
        .select("id, stamps_required, reward_description, is_active")
        .eq("salon_id", salonId)
        .order("stamps_required"),
    ]);

    const barberUserIds = new Set((barbers ?? []).map((b: any) => b.user_id));
    ownerData = {
      stats: {
        totalBookings: totalBookings ?? 0,
        totalClients: totalClients ?? 0,
        activeBarbers: activeBarbers ?? 0,
      },
      salonId,
      barbers: (barbers ?? []) as any[],
      nonBarberUsers: (allUsers ?? []).filter(
        (u: any) => !barberUserIds.has(u.id),
      ) as any[],
      services: (services ?? []) as any[],
      rewards: (rewards ?? []) as any[],
      salon: {
        id: salonId,
        name: salon?.name ?? null,
        address: salon?.address ?? null,
        phone: salon?.phone ?? null,
        cancellation_window_hours: salon?.cancellation_window_hours ?? 24,
      },
    };
  }

  const activeTab = tab ?? (barberId && !isOwner ? "agenda" : "planning");

  return (
    <AdminTabs
      tab={activeTab}
      barberId={barberId}
      barberAvailabilities={barberAvailabilities}
      ownerData={ownerData}
    />
  );
}

import { createAdminClient } from "@/lib/db/client";
import { requireAuth } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import AdminTabs from "@/components/admin/AdminTabs";
import type { ClientRow } from "@/components/admin/ClientsSection";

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

  const { data: salon } = await admin
    .from("salons")
    .select(
      "id, name, address, phone, cancellation_window_hours, opening_hours",
    )
    .limit(1)
    .single();
  const salonId = salon?.id ?? "";

  // Always fetch barbers, services and categories (needed for Planning by all roles)
  const [{ data: barbers }, { data: services }, { data: categories }] =
    await Promise.all([
      admin
        .from("barbers")
        .select(
          "id, bio, is_active, user_id, sort_order, users(full_name, email)",
        )
        .order("sort_order")
        .order("created_at"),
      admin
        .from("services")
        .select(
          "id, name, category_id, description, duration_min, price_cents, is_active, sort_order, color",
        )
        .eq("salon_id", salonId)
        .order("sort_order")
        .order("name"),
      admin
        .from("service_categories")
        .select("id, name, sort_order")
        .eq("salon_id", salonId)
        .order("sort_order"),
    ]);

  // Owner-only data
  let ownerData = null;
  if (isOwner) {
    const [
      { data: rewards },
      { data: allAvailabilities },
      { data: allBarberServices },
      { data: allExceptions },
      { data: shopClosures },
    ] = await Promise.all([
      admin
        .from("loyalty_rewards")
        .select(
          "id, stamps_required, reward_description, is_active, sort_order",
        )
        .eq("salon_id", salonId)
        .order("sort_order")
        .order("stamps_required"),
      admin
        .from("availabilities")
        .select("id, barber_id, day_of_week, start_time, end_time")
        .order("day_of_week"),
      admin.from("barber_services").select("barber_id, service_id"),
      admin
        .from("availability_exceptions")
        .select("id, barber_id, date, unavailable_all_day")
        .eq("unavailable_all_day", true)
        .order("date"),
      admin
        .from("shop_closures")
        .select("id, start_date, end_date, note")
        .eq("salon_id", salonId)
        .order("start_date"),
    ]);

    const availabilitiesByBarber: Record<string, any[]> = {};
    for (const a of allAvailabilities ?? []) {
      if (!availabilitiesByBarber[a.barber_id])
        availabilitiesByBarber[a.barber_id] = [];
      availabilitiesByBarber[a.barber_id].push(a);
    }

    const assignedServicesByBarber: Record<string, string[]> = {};
    const assignedBarbersByService: Record<string, string[]> = {};
    for (const bs of allBarberServices ?? []) {
      if (!assignedServicesByBarber[bs.barber_id])
        assignedServicesByBarber[bs.barber_id] = [];
      assignedServicesByBarber[bs.barber_id].push(bs.service_id);
      if (!assignedBarbersByService[bs.service_id])
        assignedBarbersByService[bs.service_id] = [];
      assignedBarbersByService[bs.service_id].push(bs.barber_id);
    }

    const exceptionsByBarber: Record<string, { id: string; date: string }[]> =
      {};
    for (const ex of allExceptions ?? []) {
      if (!exceptionsByBarber[ex.barber_id])
        exceptionsByBarber[ex.barber_id] = [];
      exceptionsByBarber[ex.barber_id].push({ id: ex.id, date: ex.date });
    }

    // Client list with loyalty + booking stats
    const { data: rawClients } = await admin
      .from("users")
      .select(
        "id, full_name, email, phone, created_at, loyalty_cards(stamp_count), bookings!client_id(status, start_at)",
      )
      .not("roles", "cs", '{"barber"}')
      .not("roles", "cs", '{"owner"}')
      .order("created_at", { ascending: false });

    const clients: ClientRow[] = (rawClients ?? []).map((u: any) => {
      const completedBookings = (u.bookings ?? []).filter(
        (b: any) => b.status === "completed",
      );
      const lastBooking = completedBookings.sort(
        (a: any, b: any) =>
          new Date(b.start_at).getTime() - new Date(a.start_at).getTime(),
      )[0];
      return {
        id: u.id,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        created_at: u.created_at,
        stamp_count: u.loyalty_cards?.[0]?.stamp_count ?? 0,
        completed_bookings: completedBookings.length,
        last_booking_at: lastBooking?.start_at ?? null,
      };
    });

    ownerData = {
      salonId,
      clients,
      categories: (categories ?? []) as {
        id: string;
        name: string;
        sort_order: number;
      }[],
      rewards: (rewards ?? []) as any[],
      salon: {
        id: salonId,
        name: salon?.name ?? null,
        address: salon?.address ?? null,
        phone: salon?.phone ?? null,
        cancellation_window_hours: salon?.cancellation_window_hours ?? 24,
        opening_hours:
          (salon?.opening_hours as Record<
            string,
            { open: string; close: string }
          >) ?? {},
      },
      availabilitiesByBarber,
      assignedServicesByBarber,
      assignedBarbersByService,
      exceptionsByBarber,
      shopClosures: (shopClosures ?? []) as {
        id: string;
        start_date: string;
        end_date: string;
        note: string | null;
      }[],
    };
  }

  return (
    <AdminTabs
      tab={tab ?? "planning"}
      barbers={(barbers ?? []) as any[]}
      services={(services ?? []) as any[]}
      ownerData={ownerData}
    />
  );
}

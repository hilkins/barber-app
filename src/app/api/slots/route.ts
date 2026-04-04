import { createAdminClient } from "@/lib/db/client";
import { NextRequest, NextResponse } from "next/server";
import { generateSlots } from "@/lib/availability/slots";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const barberId = searchParams.get("barberId");
  const salonId = searchParams.get("salonId");
  const serviceId = searchParams.get("serviceId");
  const date = searchParams.get("date");
  const duration = parseInt(searchParams.get("duration") ?? "30");
  if (!date) return NextResponse.json([], { status: 400 });

  const admin = createAdminClient();

  // Fetch salon opening hours once (used for both modes)
  const resolvedSalonId =
    salonId ??
    (barberId
      ? await admin
          .from("barbers")
          .select("salon_id")
          .eq("id", barberId)
          .single()
          .then((r) => r.data?.salon_id ?? null)
      : null);

  const openingHours: Record<string, { open: string; close: string }> =
    resolvedSalonId
      ? await admin
          .from("salons")
          .select("opening_hours")
          .eq("id", resolvedSalonId)
          .single()
          .then((r) => (r.data?.opening_hours as any) ?? {})
      : {};

  // Single-barber mode (existing behaviour)
  if (barberId) {
    const [{ data: avails }, { data: exceptions }, { data: bookings }] =
      await Promise.all([
        admin
          .from("availabilities")
          .select("day_of_week, start_time, end_time")
          .eq("barber_id", barberId),
        admin
          .from("availability_exceptions")
          .select("date, unavailable_all_day, start_time, end_time")
          .eq("barber_id", barberId)
          .eq("date", date),
        admin
          .from("bookings")
          .select("start_at, end_at")
          .eq("barber_id", barberId)
          .in("status", ["pending", "confirmed"]),
      ]);

    const slots = generateSlots({
      availabilities: avails ?? [],
      exceptions: exceptions ?? [],
      existingBookings: bookings ?? [],
      serviceDurationMin: duration,
      date: new Date(date + "T00:00:00Z"),
      openingHours,
    });
    return NextResponse.json(slots);
  }

  // Any-barber mode: merge slots across all barbers for this service
  if (!salonId || !serviceId) return NextResponse.json([], { status: 400 });

  const { data: barberServices } = await admin
    .from("barber_services")
    .select("barber_id, barbers!inner(is_active)")
    .eq("service_id", serviceId);

  const activeBarberIds = (barberServices ?? [])
    .filter((bs: any) => bs.barbers?.is_active)
    .map((bs: any) => bs.barber_id as string);

  if (activeBarberIds.length === 0) return NextResponse.json([]);

  const dateObj = new Date(date + "T00:00:00Z");

  // Fetch data for all barbers in parallel
  const perBarber = await Promise.all(
    activeBarberIds.map(async (bid) => {
      const [{ data: avails }, { data: exceptions }, { data: bookings }] =
        await Promise.all([
          admin
            .from("availabilities")
            .select("day_of_week, start_time, end_time")
            .eq("barber_id", bid),
          admin
            .from("availability_exceptions")
            .select("date, unavailable_all_day, start_time, end_time")
            .eq("barber_id", bid)
            .eq("date", date),
          admin
            .from("bookings")
            .select("start_at, end_at")
            .eq("barber_id", bid)
            .in("status", ["pending", "confirmed"]),
        ]);
      return {
        barberId: bid,
        slots: generateSlots({
          availabilities: avails ?? [],
          exceptions: exceptions ?? [],
          existingBookings: bookings ?? [],
          serviceDurationMin: duration,
          date: dateObj,
          openingHours,
        }),
      };
    }),
  );

  // Merge: for each unique start time keep first available barber
  const seen = new Map<string, object>();
  for (const { barberId: bid, slots } of perBarber) {
    for (const slot of slots) {
      if (!seen.has(slot.startISO)) {
        seen.set(slot.startISO, { ...slot, barberId: bid });
      }
    }
  }

  const merged = Array.from(seen.values()).sort((a: any, b: any) =>
    a.startISO.localeCompare(b.startISO),
  );
  return NextResponse.json(merged);
}

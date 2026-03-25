/**
 * Seed script for local development.
 * Run after `supabase db reset`:  pnpm seed
 *
 * Creates:
 *  - The salon (Quincy's Barbershop)
 *  - 3 barbers: Quincy (owner), Radgi, Roms
 *  - 4 services
 *  - 10 fake clients (fr locale)
 *  - ~20 bookings spread across the current month
 *  - Loyalty cards + stamp events
 */

import { createClient } from "@supabase/supabase-js";
import { faker } from "@faker-js/faker/locale/fr";
import { Temporal } from "temporal-polyfill";

const SALON_TZ = "Europe/Paris";

/** Build a Date from a local Paris wall-clock time, regardless of system TZ. */
function parisDate(
  year: number,
  month0: number,
  day: number,
  h: number,
  m: number,
): Date {
  const zdt = Temporal.ZonedDateTime.from({
    timeZone: SALON_TZ,
    year,
    month: month0 + 1,
    day,
    hour: h,
    minute: m,
    second: 0,
    millisecond: 0,
  });
  return new Date(zdt.epochMilliseconds);
}
// ── Env ──────────────────────────────────────────────────────────────────────

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
  );
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ── Helpers ───────────────────────────────────────────────────────────────────

async function createUser(
  email: string,
  fullName: string,
  password = "password123",
) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) throw new Error(`createUser(${email}): ${error.message}`);
  return data.user;
}

// ── Seed ──────────────────────────────────────────────────────────────────────

async function seed() {
  console.log("🌱  Seeding…");

  // ── Salon ──────────────────────────────────────────────────────────────────
  const { data: salon, error: salonErr } = await admin
    .from("salons")
    .insert({
      name: "Quincy's Barbershop",
      address: "12 rue du Faubourg Saint-Antoine, 75011 Paris",
      phone: "+33 1 42 00 00 00",
      cancellation_window_hours: 24,
    })
    .select()
    .single();
  if (salonErr) throw salonErr;
  console.log(`  salon: ${salon.id}`);

  // ── Staff ──────────────────────────────────────────────────────────────────
  const quincyUser = await createUser("quincy@salon.local", "Quincy");
  const radgiUser = await createUser("radgi@salon.local", "Radgi");
  const romsUser = await createUser("roms@salon.local", "Roms");

  await admin.from("users").insert([
    {
      id: quincyUser.id,
      email: "quincy@salon.local",
      full_name: "Quincy",
      phone: "+33 6 11 22 33 44",
      roles: ["owner", "barber"],
      sms_opt_in: true,
    },
    {
      id: radgiUser.id,
      email: "radgi@salon.local",
      full_name: "Radgi",
      phone: "+33 6 55 66 77 88",
      roles: ["barber"],
      sms_opt_in: false,
    },
    {
      id: romsUser.id,
      email: "roms@salon.local",
      full_name: "Roms",
      phone: "+33 6 99 00 11 22",
      roles: ["barber"],
      sms_opt_in: false,
    },
  ]);

  await admin
    .from("salons")
    .update({ owner_id: quincyUser.id })
    .eq("id", salon.id);

  const { data: barbers } = await admin
    .from("barbers")
    .insert([
      {
        user_id: quincyUser.id,
        salon_id: salon.id,
        bio: "Fondateur de Quincy's. Expert en coupes classiques et dégradés américains. 12 ans d'expérience.",
        is_active: true,
      },
      {
        user_id: radgiUser.id,
        salon_id: salon.id,
        bio: "Spécialiste en coupes afro et textures. Maître dans les designs sur mesure.",
        is_active: true,
      },
      {
        user_id: romsUser.id,
        salon_id: salon.id,
        bio: "Expert barbe et rasage traditionnel. Passionné par les finitions soignées.",
        is_active: true,
      },
    ])
    .select();

  const [quincy, radgi, roms] = barbers!;
  console.log(`  barbers: Quincy, Radgi, Roms`);

  // ── Services ───────────────────────────────────────────────────────────────
  function svc(
    category: string,
    name: string,
    duration_min: number,
    price_cents: number,
    description?: string,
  ) {
    return {
      salon_id: salon.id,
      category,
      name,
      duration_min,
      price_cents,
      description: description ?? null,
      is_active: true,
    };
  }

  const { data: services } = await admin
    .from("services")
    .insert([
      // Cheveux
      svc("Cheveux", "Coupe Adulte", 30, 2000),
      svc("Cheveux", "Coupe Enfant", 30, 1300, "Jusqu'à 11 ans inclus"),
      svc(
        "Cheveux",
        "Coupe -18 ans",
        30,
        1500,
        "Sur présentation de justificatif",
      ),
      svc("Cheveux", "Contours", 30, 800),
      svc("Cheveux", "Coloration - Cheveux", 30, 3000),
      svc("Cheveux", "Défrisage - Cheveux", 30, 2000),
      svc("Cheveux", "Shampoing", 30, 2000, "Avec masque capillaire"),
      svc("Cheveux", "Curly", 30, 2000),
      // Formules
      svc("Formules", "Coupe + Barbe", 45, 3000),
      svc("Formules", "Coupe + soin", 45, 4000),
      svc("Formules", "Coupe + barbe + soin", 60, 5000),
      // Barbe
      svc("Barbe", "Taille de Barbe", 30, 1500),
      svc("Barbe", "Rasage de prêt", 30, 2800),
      svc("Barbe", "Coloration Barbe", 30, 3000),
      svc("Barbe", "Contour de barbe", 15, 800),
      // Soins du visage
      svc("Soins du visage", "Black mask", 30, 1800),
      svc("Soins du visage", "Savon noir", 30, 1200),
      svc("Soins du visage", "Vapozone", 30, 1000),
      svc("Soins du visage", "Cire", 30, 1000),
      // Locks
      svc(
        "Locks",
        "Depart de locks",
        180,
        0,
        "Twist ou crochet — prix selon longueur",
      ),
      svc(
        "Locks",
        "Entretiens de locks",
        180,
        0,
        "Tracés en twist ou au crochet",
      ),
    ])
    .select();

  // Named references for bookings & barber_services
  const byName = Object.fromEntries(services!.map((s) => [s.name, s]));
  const svcCoupeAdulte = byName["Coupe Adulte"];
  const svcTailleBarbe = byName["Taille de Barbe"];
  const svcCoupeBarbe = byName["Coupe + Barbe"];
  const svcCoupeSoin = byName["Coupe + soin"];
  const svcCoupeBarbeSoin = byName["Coupe + barbe + soin"];
  const svcRasage = byName["Rasage de prêt"];
  const svcBlackMask = byName["Black mask"];
  const svcShampoing = byName["Shampoing"];
  const svcCurly = byName["Curly"];
  const svcColCheveux = byName["Coloration - Cheveux"];

  // All barbers offer the core services; Radgi specialises in Curly/Locks
  const allCoreServices = [
    svcCoupeAdulte,
    svcTailleBarbe,
    svcCoupeBarbe,
    svcCoupeSoin,
    svcCoupeBarbeSoin,
    svcRasage,
    svcBlackMask,
    svcShampoing,
  ];

  await admin.from("barber_services").insert([
    // Quincy — all core + coloration
    ...allCoreServices.map((s) => ({ barber_id: quincy.id, service_id: s.id })),
    { barber_id: quincy.id, service_id: svcColCheveux.id },
    // Radgi — all core + curly
    ...allCoreServices.map((s) => ({ barber_id: radgi.id, service_id: s.id })),
    { barber_id: radgi.id, service_id: svcCurly.id },
    // Roms — all core
    ...allCoreServices.map((s) => ({ barber_id: roms.id, service_id: s.id })),
  ]);

  // ── Availabilities ─────────────────────────────────────────────────────────
  // Salon hours: Mon–Thu 09:00–18:00 · Fri–Sat 09:00–20:00 · Sun closed
  // Radgi off on Monday. Roms off on Saturday.
  function avail(barber_id: string, day_of_week: number, end_time: string) {
    return { barber_id, day_of_week, start_time: "09:00", end_time };
  }

  await admin.from("availabilities").insert([
    // Quincy: Mon–Sat
    avail(quincy.id, 1, "18:00"),
    avail(quincy.id, 2, "18:00"),
    avail(quincy.id, 3, "18:00"),
    avail(quincy.id, 4, "18:00"),
    avail(quincy.id, 5, "20:00"),
    avail(quincy.id, 6, "20:00"),
    // Radgi: Tue–Sat
    avail(radgi.id, 2, "18:00"),
    avail(radgi.id, 3, "18:00"),
    avail(radgi.id, 4, "18:00"),
    avail(radgi.id, 5, "20:00"),
    avail(radgi.id, 6, "20:00"),
    // Roms: Mon–Fri
    avail(roms.id, 1, "18:00"),
    avail(roms.id, 2, "18:00"),
    avail(roms.id, 3, "18:00"),
    avail(roms.id, 4, "18:00"),
    avail(roms.id, 5, "20:00"),
  ]);

  // ── Loyalty rewards ────────────────────────────────────────────────────────
  await admin.from("loyalty_rewards").insert([
    {
      salon_id: salon.id,
      stamps_required: 10,
      reward_description: "1 coupe offerte",
      is_active: true,
    },
    {
      salon_id: salon.id,
      stamps_required: 5,
      reward_description: "20% de réduction sur votre prochaine visite",
      is_active: true,
    },
  ]);

  // ── Clients (20) ───────────────────────────────────────────────────────────
  faker.seed(42); // reproducible names

  const clientData = Array.from({ length: 20 }, () => ({
    fullName: faker.person.fullName(),
    email: faker.internet.email().toLowerCase(),
    phone: faker.phone.number({ style: "national" }),
    smsOptIn: faker.datatype.boolean(),
  }));

  const clientUsers = await Promise.all(
    clientData.map((c) => createUser(c.email, c.fullName)),
  );

  await admin.from("users").insert(
    clientUsers.map((u, i) => ({
      id: u.id,
      email: clientData[i].email,
      full_name: clientData[i].fullName,
      phone: clientData[i].phone,
      roles: ["client"],
      sms_opt_in: clientData[i].smsOptIn,
    })),
  );
  console.log(`  clients: ${clientData.map((c) => c.fullName).join(", ")}`);

  // ── Bookings — dynamic fill-rate generator ─────────────────────────────────
  // Target: ~50% fill Mon–Fri · ~80% fill Saturday
  // Slots are 30-min aligned; service duration prevents per-barber overlaps.

  type DayHours = Record<number, { start: number; end: number }>;
  // minutes since midnight
  const barberHours: Record<string, DayHours> = {
    [quincy.id]: {
      1: { start: 540, end: 1080 },
      2: { start: 540, end: 1080 },
      3: { start: 540, end: 1080 },
      4: { start: 540, end: 1080 },
      5: { start: 540, end: 1200 },
      6: { start: 540, end: 1200 },
    },
    [radgi.id]: {
      2: { start: 540, end: 1080 },
      3: { start: 540, end: 1080 },
      4: { start: 540, end: 1080 },
      5: { start: 540, end: 1200 },
      6: { start: 540, end: 1200 },
    },
    [roms.id]: {
      1: { start: 540, end: 1080 },
      2: { start: 540, end: 1080 },
      3: { start: 540, end: 1080 },
      4: { start: 540, end: 1080 },
      5: { start: 540, end: 1200 },
    },
  };

  // Services weighted by booking frequency (Coupe Adulte most common)
  const barberSvcs: Record<string, (typeof svcCoupeAdulte)[]> = {
    [quincy.id]: [
      svcCoupeAdulte,
      svcCoupeAdulte,
      svcCoupeAdulte,
      svcTailleBarbe,
      svcTailleBarbe,
      svcCoupeBarbe,
      svcCoupeSoin,
      svcCoupeBarbeSoin,
      svcRasage,
      svcBlackMask,
      svcShampoing,
      svcColCheveux,
    ],
    [radgi.id]: [
      svcCoupeAdulte,
      svcCoupeAdulte,
      svcCoupeAdulte,
      svcTailleBarbe,
      svcTailleBarbe,
      svcCoupeBarbe,
      svcCoupeSoin,
      svcCoupeBarbeSoin,
      svcRasage,
      svcBlackMask,
      svcShampoing,
      svcCurly,
      svcCurly,
    ],
    [roms.id]: [
      svcCoupeAdulte,
      svcCoupeAdulte,
      svcCoupeAdulte,
      svcTailleBarbe,
      svcTailleBarbe,
      svcCoupeBarbe,
      svcCoupeSoin,
      svcCoupeBarbeSoin,
      svcRasage,
      svcBlackMask,
      svcShampoing,
    ],
  };

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const bookingInserts: any[] = [];

  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const date = new Date(year, month, dayNum);
    const dow = date.getDay(); // 0 = Sunday
    if (dow === 0) continue;

    const fillRate = dow === 6 ? 0.8 : 0.5;

    for (const barber of [quincy, radgi, roms]) {
      const hours = barberHours[barber.id]?.[dow];
      if (!hours) continue;

      // All 30-min aligned candidate slot starts
      const allSlots: number[] = [];
      for (let t = hours.start; t + 30 <= hours.end; t += 30) allSlots.push(t);

      const candidates = faker.helpers
        .shuffle([...allSlots])
        .slice(0, Math.round(allSlots.length * fillRate))
        .sort((a, b) => a - b);

      // Greedy assign — skip if overlaps an already-booked range
      const booked: Array<{ s: number; e: number }> = [];

      for (const slotMin of candidates) {
        const service = faker.helpers.arrayElement(barberSvcs[barber.id]);
        const endMin = slotMin + service.duration_min;

        if (booked.some(({ s, e }) => slotMin < e && endMin > s)) continue;
        booked.push({ s: slotMin, e: endMin });

        const startDate = parisDate(
          year,
          month,
          dayNum,
          Math.floor(slotMin / 60),
          slotMin % 60,
        );
        const endDate = parisDate(
          year,
          month,
          dayNum,
          Math.floor(endMin / 60),
          endMin % 60,
        );
        const isPastSlot = startDate < now;

        let status: string;
        if (isPastSlot) {
          const r = faker.number.float();
          status = r < 0.04 ? "cancelled" : r < 0.13 ? "no_show" : "completed";
        } else {
          status = faker.number.float() < 0.15 ? "pending" : "confirmed";
        }

        bookingInserts.push({
          salon_id: salon.id,
          client_id: faker.helpers.arrayElement(clientUsers).id,
          barber_id: barber.id,
          service_id: service.id,
          start_at: startDate.toISOString(),
          end_at: endDate.toISOString(),
          status,
          sms_reminder_sent: isPastSlot,
        });
      }
    }
  }

  const { data: bookings, error: bkErr } = await admin
    .from("bookings")
    .insert(bookingInserts)
    .select();
  if (bkErr) throw bkErr;
  console.log(`  bookings: ${bookings.length} across the month`);

  // ── Loyalty cards + stamps ─────────────────────────────────────────────────
  const { data: cards } = await admin
    .from("loyalty_cards")
    .insert(
      clientUsers.map((u) => ({
        client_id: u.id,
        salon_id: salon.id,
        stamp_count: 0,
        total_visits: 0,
      })),
    )
    .select();

  const cardByClient = Object.fromEntries(cards!.map((c) => [c.client_id, c]));

  const completedBookings = bookings.filter((b) => b.status === "completed");
  if (completedBookings.length > 0) {
    await admin.from("loyalty_stamp_events").insert(
      completedBookings.map((b) => ({
        booking_id: b.id,
        loyalty_card_id: cardByClient[b.client_id].id,
      })),
    );

    // Update stamp counts
    const stampsByClient: Record<string, number> = {};
    for (const b of completedBookings) {
      stampsByClient[b.client_id] = (stampsByClient[b.client_id] ?? 0) + 1;
    }
    await Promise.all(
      Object.entries(stampsByClient).map(([clientId, count]) =>
        admin
          .from("loyalty_cards")
          .update({ stamp_count: count, total_visits: count })
          .eq("client_id", clientId)
          .eq("salon_id", salon.id),
      ),
    );
  }

  console.log("✅  Done.");
}

seed().catch((err) => {
  console.error("❌ ", err);
  process.exit(1);
});

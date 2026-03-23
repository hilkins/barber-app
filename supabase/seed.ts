/**
 * Seed script for local development.
 * Run after `supabase db reset`:  pnpm seed
 *
 * Creates:
 *  - The salon (Quincy's Barbershop)
 *  - 3 barbers: Quincy (owner), Radji, Roms
 *  - 4 services
 *  - 10 fake clients (fr locale)
 *  - ~20 bookings spread across the current month
 *  - Loyalty cards + stamp events
 */

import { createClient } from "@supabase/supabase-js";
import { faker } from "@faker-js/faker/locale/fr";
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

function monthDay(offset: number, time: string): string {
  const d = new Date();
  d.setDate(1);
  d.setDate(d.getDate() + offset);
  const [h, m] = time.split(":").map(Number);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

function addMinutes(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

function isPast(offset: number): boolean {
  const d = new Date();
  d.setDate(1);
  d.setDate(d.getDate() + offset);
  d.setHours(23, 59, 59, 999);
  return d < new Date();
}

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
  const radjiUser = await createUser("radji@salon.local", "Radji");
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
      id: radjiUser.id,
      email: "radji@salon.local",
      full_name: "Radji",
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
        user_id: radjiUser.id,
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

  const [quincy, radji, roms] = barbers!;
  console.log(`  barbers: Quincy, Radji, Roms`);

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
      svc("Cheveux", "Locks", 120, 0, "Départ et entretien"),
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

  // All barbers offer the core services; Radji specialises in Curly/Locks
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
    // Radji — all core + curly
    ...allCoreServices.map((s) => ({ barber_id: radji.id, service_id: s.id })),
    { barber_id: radji.id, service_id: svcCurly.id },
    // Roms — all core
    ...allCoreServices.map((s) => ({ barber_id: roms.id, service_id: s.id })),
  ]);

  // ── Availabilities ─────────────────────────────────────────────────────────
  await admin.from("availabilities").insert([
    // Quincy: Mon–Sat
    {
      barber_id: quincy.id,
      day_of_week: 1,
      start_time: "09:00",
      end_time: "19:00",
    },
    {
      barber_id: quincy.id,
      day_of_week: 2,
      start_time: "09:00",
      end_time: "19:00",
    },
    {
      barber_id: quincy.id,
      day_of_week: 3,
      start_time: "09:00",
      end_time: "19:00",
    },
    {
      barber_id: quincy.id,
      day_of_week: 4,
      start_time: "09:00",
      end_time: "19:00",
    },
    {
      barber_id: quincy.id,
      day_of_week: 5,
      start_time: "09:00",
      end_time: "19:00",
    },
    {
      barber_id: quincy.id,
      day_of_week: 6,
      start_time: "10:00",
      end_time: "18:00",
    },
    // Radji: Tue–Sat
    {
      barber_id: radji.id,
      day_of_week: 2,
      start_time: "10:00",
      end_time: "20:00",
    },
    {
      barber_id: radji.id,
      day_of_week: 3,
      start_time: "10:00",
      end_time: "20:00",
    },
    {
      barber_id: radji.id,
      day_of_week: 4,
      start_time: "10:00",
      end_time: "20:00",
    },
    {
      barber_id: radji.id,
      day_of_week: 5,
      start_time: "10:00",
      end_time: "20:00",
    },
    {
      barber_id: radji.id,
      day_of_week: 6,
      start_time: "10:00",
      end_time: "18:00",
    },
    // Roms: Mon–Fri
    {
      barber_id: roms.id,
      day_of_week: 1,
      start_time: "09:00",
      end_time: "18:00",
    },
    {
      barber_id: roms.id,
      day_of_week: 2,
      start_time: "09:00",
      end_time: "18:00",
    },
    {
      barber_id: roms.id,
      day_of_week: 3,
      start_time: "09:00",
      end_time: "18:00",
    },
    {
      barber_id: roms.id,
      day_of_week: 4,
      start_time: "09:00",
      end_time: "18:00",
    },
    {
      barber_id: roms.id,
      day_of_week: 5,
      start_time: "09:00",
      end_time: "18:00",
    },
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

  // ── Clients (10) ───────────────────────────────────────────────────────────
  faker.seed(42); // reproducible names

  const clientData = Array.from({ length: 10 }, () => ({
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

  // ── Bookings across current month ──────────────────────────────────────────
  // day offset → [barber, service, time, client index]
  const schedule: Array<
    [number, typeof quincy, typeof svcCoupeAdulte, string, number]
  > = [
    [1, quincy, svcCoupeAdulte, "09:30", 0],
    [2, radji, svcCoupeBarbe, "10:00", 1],
    [4, roms, svcTailleBarbe, "11:00", 3],
    [6, quincy, svcColCheveux, "14:00", 4],
    [7, radji, svcCoupeAdulte, "15:00", 7], // no_show if past
    [9, roms, svcCoupeBarbeSoin, "09:00", 2],
    [11, quincy, svcCoupeAdulte, "10:30", 8],
    [13, radji, svcTailleBarbe, "16:00", 9],
    [14, roms, svcCoupeSoin, "11:00", 5],
    [16, quincy, svcCoupeBarbe, "13:00", 6],
    [18, radji, svcCurly, "09:00", 0],
    [19, roms, svcRasage, "14:00", 1],
    [20, quincy, svcCoupeBarbe, "10:00", 3],
    [21, radji, svcCoupeAdulte, "11:30", 4],
    [23, roms, svcBlackMask, "15:00", 7],
    [24, quincy, svcColCheveux, "09:30", 2],
    [25, radji, svcCoupeAdulte, "16:00", 8],
    [26, roms, svcShampoing, "10:00", 9],
    [27, quincy, svcCoupeAdulte, "13:00", 6],
    [28, radji, svcCoupeBarbeSoin, "17:00", 5],
  ];

  const NO_SHOW_OFFSET = 7;
  const CANCELLED_OFFSET = 10;

  const bookingInserts = schedule.map(
    ([offset, barber, service, time, clientIdx]) => {
      const start = monthDay(offset, time);
      const end = addMinutes(start, service.duration_min);
      const past = isPast(offset);

      let status: string;
      if (offset === NO_SHOW_OFFSET) {
        status = past ? "no_show" : "confirmed";
      } else {
        status = past ? "completed" : offset >= 23 ? "pending" : "confirmed";
      }

      return {
        salon_id: salon.id,
        client_id: clientUsers[clientIdx].id,
        barber_id: barber.id,
        service_id: service.id,
        start_at: start,
        end_at: end,
        status,
        sms_reminder_sent: past,
      };
    },
  );

  // Cancelled booking
  bookingInserts.push({
    salon_id: salon.id,
    client_id: clientUsers[5].id,
    barber_id: quincy.id,
    service_id: svcCoupeAdulte.id,
    start_at: monthDay(CANCELLED_OFFSET, "14:00"),
    end_at: addMinutes(
      monthDay(CANCELLED_OFFSET, "14:00"),
      svcCoupeAdulte.duration_min,
    ),
    status: "cancelled",
    sms_reminder_sent: false,
  } as any);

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

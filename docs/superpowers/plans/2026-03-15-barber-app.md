# Barber App Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App web de réservation pour salon de coiffure — plusieurs coiffeurs, SumUp (empreinte carte), fidélité (tampons), OAuth Google, notifications email/SMS.

**Architecture:** Next.js 15 monolithe (App Router + Server Actions) sur Railway/Render/Hetzner+Coolify. Supabase PostgreSQL + Auth. Toutes les mutations via Server Actions côté serveur uniquement.

**Tech Stack:** Next.js 15, TypeScript, Supabase, SumUp API, Brevo (email), ISmsProvider abstrait, Trigger.dev (cron), Tailwind CSS, shadcn/ui, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-03-15-barber-app-design.md`

---

## Structure des fichiers

```
src/
  app/
    (public)/
      page.tsx                          # Landing salon
      barbers/
        page.tsx                        # Liste coiffeurs
        [id]/page.tsx                   # Profil coiffeur
      booking/
        page.tsx                        # Tunnel réservation
        _components/
          BarberStep.tsx
          ServiceStep.tsx
          SlotStep.tsx
          AuthStep.tsx
          PaymentStep.tsx
          ConfirmationStep.tsx
    (client)/
      layout.tsx
      account/page.tsx
      history/page.tsx
      loyalty/page.tsx
    (barber)/
      layout.tsx
      dashboard/page.tsx
      availability/page.tsx
      bookings/[id]/page.tsx
    (admin)/
      layout.tsx
      dashboard/page.tsx
      barbers/page.tsx
      services/page.tsx
      loyalty-rewards/page.tsx
      settings/page.tsx
    auth/error/page.tsx
    api/
      webhooks/sumup/route.ts
      webhooks/sms-delivery/route.ts
      auth/callback/route.ts
      barbers/route.ts
      slots/route.ts
      health/route.ts

  lib/
    db/client.ts
    db/types.ts
    auth/session.ts
    sumup/client.ts
    email/client.ts
    email/templates/booking-confirmation.ts
    email/templates/booking-reminder.ts
    email/templates/booking-cancelled.ts
    sms/provider.ts
    sms/brevo.ts
    sms/factory.ts
    availability/slots.ts

  actions/
    booking.ts
    availability.ts
    loyalty.ts
    admin.ts

  components/
    ui/                   # shadcn/ui
    BookingTunnel.tsx
    AgendaWeekView.tsx
    StampCard.tsx
    AvailabilityCalendar.tsx

  middleware.ts

supabase/
  migrations/
    001_initial_schema.sql
    002_indexes_constraints.sql
    003_add_sms_reminder_sent.sql

trigger/
  trigger.config.ts
  jobs/send-reminders.ts
  jobs/cleanup-locks.ts
  jobs/check-sumup-expiry.ts

tests/
  unit/availability/slots.test.ts
  unit/sms/factory.test.ts
  unit/sumup/client.test.ts
  e2e/seed.ts
  e2e/booking-flow.spec.ts
  e2e/no-show.spec.ts
  e2e/loyalty.spec.ts
```

---

## Chunk 1: Foundation

### Task 1: Init projet

- [ ] Scaffolder Next.js 15

```bash
npx create-next-app@latest . \
  --typescript --tailwind --app --src-dir \
  --import-alias "@/*" --no-eslint
```

- [ ] Installer les dépendances

```bash
npm install @supabase/supabase-js @supabase/ssr \
  @trigger.dev/sdk date-fns zod lucide-react

npm install -D vitest @vitejs/plugin-react \
  @playwright/test @testing-library/react jsdom
```

- [ ] shadcn/ui (interactif — choisir: Default, Slate, CSS variables: yes)

```bash
npx shadcn@latest init
npx shadcn@latest add button input label card badge calendar toast
```

- [ ] Créer `.env.local.example`

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
SUMUP_API_KEY=
SUMUP_MERCHANT_CODE=
BREVO_API_KEY=
BREVO_EMAIL_SENDER=noreply@lesalon.fr
BREVO_EMAIL_SENDER_NAME=Le Salon
BREVO_SMS_API_KEY=
BREVO_SMS_SENDER=Salon
SMS_PROVIDER=brevo
TRIGGER_SECRET_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

- [ ] `vitest.config.ts`

```typescript
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', globals: true },
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
})
```

- [ ] Ajouter scripts dans `package.json`

```json
"test": "vitest run",
"test:watch": "vitest",
"test:e2e": "playwright test"
```

- [ ] Commit

```bash
git add . && git commit -m "feat: project setup — Next.js 15, shadcn/ui, Vitest"
```

---

### Task 2: Schéma BDD

**Files:** `supabase/migrations/001_initial_schema.sql`, `002_indexes_constraints.sql`, `003_add_sms_reminder_sent.sql`

- [ ] Configurer Supabase CLI

```bash
npm install -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
# ou pour dev local : supabase start
```

- [ ] `supabase/migrations/001_initial_schema.sql`

```sql
create extension if not exists "uuid-ossp";

create table public.users (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null unique,
  full_name text,
  phone text,
  roles text[] not null default '{"client"}',
  sms_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.salons (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  description text,
  address text,
  phone text,
  opening_hours jsonb not null default '{}',
  cancellation_window_hours int not null default 24,
  owner_id uuid references public.users(id),
  created_at timestamptz not null default now()
);

create table public.barbers (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.users(id) on delete cascade,
  salon_id uuid references public.salons(id) on delete cascade,
  bio text,
  photo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default uuid_generate_v4(),
  salon_id uuid references public.salons(id) on delete cascade,
  name text not null,
  duration_min int not null,
  price_cents int not null,
  is_active boolean not null default true
);

create table public.barber_services (
  barber_id uuid references public.barbers(id) on delete cascade,
  service_id uuid references public.services(id) on delete cascade,
  primary key (barber_id, service_id)
);

create table public.availabilities (
  id uuid primary key default uuid_generate_v4(),
  barber_id uuid references public.barbers(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null
);

create table public.availability_exceptions (
  id uuid primary key default uuid_generate_v4(),
  barber_id uuid references public.barbers(id) on delete cascade,
  date date not null,
  unavailable_all_day boolean not null default true,
  start_time time,
  end_time time,
  note text
);

create table public.bookings (
  id uuid primary key default uuid_generate_v4(),
  salon_id uuid references public.salons(id) on delete restrict,
  client_id uuid references public.users(id) on delete set null,
  barber_id uuid references public.barbers(id) on delete restrict,
  service_id uuid references public.services(id) on delete restrict,
  guest_email text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending','confirmed','completed','cancelled','no_show','no_show_failed')),
  sumup_checkout_id text,
  sumup_authorized_amount_cents int,
  sumup_auth_expires_at timestamptz,
  lock_expires_at timestamptz,
  cancellation_reason text,
  cancelled_by uuid references public.users(id),
  sms_reminder_sent boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.loyalty_cards (
  id uuid primary key default uuid_generate_v4(),
  client_id uuid references public.users(id) on delete cascade,
  salon_id uuid references public.salons(id) on delete cascade,
  stamp_count int not null default 0,
  total_visits int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_id, salon_id)
);

create table public.loyalty_rewards (
  id uuid primary key default uuid_generate_v4(),
  salon_id uuid references public.salons(id) on delete cascade,
  stamps_required int not null,
  reward_description text not null,
  is_active boolean not null default true
);

create table public.loyalty_redemptions (
  id uuid primary key default uuid_generate_v4(),
  loyalty_card_id uuid references public.loyalty_cards(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete restrict,
  reward_id uuid references public.loyalty_rewards(id) on delete restrict,
  validated_by uuid references public.users(id),
  redeemed_at timestamptz not null default now()
);

create table public.loyalty_stamp_events (
  id uuid primary key default uuid_generate_v4(),
  booking_id uuid references public.bookings(id) on delete cascade unique,
  loyalty_card_id uuid references public.loyalty_cards(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.sms_logs (
  id uuid primary key default uuid_generate_v4(),
  booking_id uuid references public.bookings(id) on delete cascade,
  phone_hash text,
  provider text,
  message_id text,
  status text not null default 'sent' check (status in ('sent','delivered','failed')),
  sent_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  error text
);

create or replace function update_updated_at()
returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

create trigger users_updated_at before update on public.users
  for each row execute function update_updated_at();
create trigger loyalty_cards_updated_at before update on public.loyalty_cards
  for each row execute function update_updated_at();
create trigger sms_logs_updated_at before update on public.sms_logs
  for each row execute function update_updated_at();
```

- [ ] `supabase/migrations/002_indexes_constraints.sql`

```sql
create unique index bookings_slot_lock
  on public.bookings (barber_id, start_at)
  where status in ('pending', 'confirmed');

create index bookings_salon_status on public.bookings (salon_id, status);
create index bookings_client on public.bookings (client_id);
create index bookings_start_at on public.bookings (start_at);
create index availabilities_barber on public.availabilities (barber_id, day_of_week);
create index exceptions_barber_date on public.availability_exceptions (barber_id, date);
```

- [ ] Appliquer les migrations

```bash
supabase db push
```

- [ ] Commit

```bash
git add supabase/
git commit -m "feat: database schema — all tables, slot lock index"
```

---

### Task 3: Client Supabase, types, session

**Files:** `src/lib/db/client.ts`, `src/lib/db/types.ts`, `src/lib/auth/session.ts`

- [ ] `src/lib/db/client.ts`

```typescript
import { createServerClient } from '@supabase/ssr'
import { createClient as createSBClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export function createClient() {
  const cookieStore = cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) =>
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          ),
      },
    }
  )
}

export function createAdminClient() {
  return createSBClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}
```

- [ ] `src/lib/db/types.ts`

```typescript
export type Role = 'client' | 'barber' | 'owner'
export type BookingStatus =
  | 'pending' | 'confirmed' | 'completed'
  | 'cancelled' | 'no_show' | 'no_show_failed'

export interface User {
  id: string; email: string; full_name: string | null
  phone: string | null; roles: Role[]; sms_opt_in: boolean
  created_at: string; updated_at: string
}
export interface Salon {
  id: string; name: string; description: string | null
  address: string | null; phone: string | null
  opening_hours: Record<string, { open: string; close: string }>
  cancellation_window_hours: number; owner_id: string | null; created_at: string
}
export interface Barber {
  id: string; user_id: string; salon_id: string
  bio: string | null; photo_url: string | null; is_active: boolean; created_at: string
}
export interface Service {
  id: string; salon_id: string; name: string
  duration_min: number; price_cents: number; is_active: boolean
}
export interface Booking {
  id: string; salon_id: string; client_id: string | null; barber_id: string
  service_id: string; guest_email: string | null; start_at: string; end_at: string
  status: BookingStatus; sumup_checkout_id: string | null
  sumup_authorized_amount_cents: number | null; sumup_auth_expires_at: string | null
  lock_expires_at: string | null; cancellation_reason: string | null
  cancelled_by: string | null; sms_reminder_sent: boolean; created_at: string
}
export interface LoyaltyCard {
  id: string; client_id: string; salon_id: string
  stamp_count: number; total_visits: number; created_at: string; updated_at: string
}
export interface LoyaltyReward {
  id: string; salon_id: string; stamps_required: number
  reward_description: string; is_active: boolean
}
```

- [ ] `src/lib/auth/session.ts`

```typescript
import { createClient } from '@/lib/db/client'
import { createAdminClient } from '@/lib/db/client'
import type { Role, User } from '@/lib/db/types'
import { redirect } from 'next/navigation'

export async function getSession() {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

export async function getUser(): Promise<User | null> {
  const session = await getSession()
  if (!session) return null
  const admin = createAdminClient()
  const { data } = await admin.from('users').select('*').eq('id', session.user.id).single()
  return data
}

export async function requireAuth(): Promise<User> {
  const user = await getUser()
  if (!user) redirect('/auth/login')
  return user
}

export async function requireRole(role: Role): Promise<User> {
  const user = await requireAuth()
  if (!user.roles.includes(role)) redirect('/')
  return user
}
```

- [ ] Commit

```bash
git add src/lib/
git commit -m "feat: supabase client, types, auth helpers"
```

---

### Task 4: Auth OAuth + pages auth

**Files:** `src/app/api/auth/callback/route.ts`, `src/app/auth/error/page.tsx`, `src/middleware.ts`

- [ ] `src/app/api/auth/callback/route.ts`

```typescript
import { createClient, createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = createClient()
    const { data: { session }, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error && session) {
      const admin = createAdminClient()
      const { data: existing } = await admin
        .from('users').select('id').eq('id', session.user.id).single()
      if (!existing) {
        await admin.from('users').insert({
          id: session.user.id,
          email: session.user.email!,
          full_name: session.user.user_metadata?.full_name ?? null,
          roles: ['client'],
        })
      }
      return NextResponse.redirect(`${origin}${next}`)
    }
  }
  return NextResponse.redirect(`${origin}/auth/error`)
}
```

- [ ] `src/app/auth/error/page.tsx`

```typescript
export default function AuthError() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-2">Erreur de connexion</h1>
        <p className="text-gray-500 mb-4">La connexion a échoué. Veuillez réessayer.</p>
        <a href="/booking" className="text-blue-600 underline">Retour à la réservation</a>
      </div>
    </div>
  )
}
```

- [ ] `src/middleware.ts`

```typescript
import { createServerClient } from '@supabase/ssr'
import { NextRequest, NextResponse } from 'next/server'

const PROTECTED = ['/account', '/history', '/loyalty', '/dashboard', '/admin']

export async function middleware(request: NextRequest) {
  const response = NextResponse.next()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cs) => cs.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)),
      },
    }
  )
  const { data: { session } } = await supabase.auth.getSession()
  const path = request.nextUrl.pathname
  if (PROTECTED.some(p => path.startsWith(p)) && !session) {
    return NextResponse.redirect(new URL('/auth/login', request.url))
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
}
```

- [ ] Configurer Google OAuth dans Supabase dashboard

```
Authentication > Providers > Google > Enable
Redirect URL: $NEXT_PUBLIC_APP_URL/api/auth/callback
```

- [ ] Commit

```bash
git add src/app/api/auth/ src/app/auth/ src/middleware.ts
git commit -m "feat: google oauth, auth error page, route protection"
```

---

## Chunk 2: Disponibilités et Tunnel

### Task 5: Génération créneaux (TDD)

**Files:** `src/lib/availability/slots.ts`, `tests/unit/availability/slots.test.ts`

- [ ] Écrire les tests

```typescript
// tests/unit/availability/slots.test.ts
import { describe, it, expect } from 'vitest'
import { generateSlots } from '@/lib/availability/slots'

describe('generateSlots', () => {
  it('generates slots from simple availability', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 1, start_time: '09:00', end_time: '12:00' }],
      exceptions: [], existingBookings: [],
      serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots).toHaveLength(6)
    expect(slots[0].start).toBe('09:00')
    expect(slots[5].start).toBe('11:30')
  })

  it('excludes conflicting booking slots', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 1, start_time: '09:00', end_time: '12:00' }],
      exceptions: [],
      existingBookings: [{ start_at: '2026-03-16T09:00:00Z', end_at: '2026-03-16T09:30:00Z' }],
      serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots.find(s => s.start === '09:00')).toBeUndefined()
    expect(slots.find(s => s.start === '09:30')).toBeDefined()
  })

  it('returns empty when no availability that day', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 2, start_time: '09:00', end_time: '18:00' }],
      exceptions: [], existingBookings: [],
      serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots).toHaveLength(0)
  })

  it('blocks all day on unavailable_all_day exception', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 1, start_time: '09:00', end_time: '18:00' }],
      exceptions: [{ date: '2026-03-16', unavailable_all_day: true }],
      existingBookings: [], serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots).toHaveLength(0)
  })

  it('applies reduced hours from partial exception', () => {
    const slots = generateSlots({
      availabilities: [{ day_of_week: 1, start_time: '09:00', end_time: '18:00' }],
      exceptions: [{ date: '2026-03-16', unavailable_all_day: false, start_time: '11:00', end_time: '18:00' }],
      existingBookings: [], serviceDurationMin: 30, date: new Date('2026-03-16'),
    })
    expect(slots[0].start).toBe('11:00')
    expect(slots.find(s => s.start === '09:00')).toBeUndefined()
  })
})
```

- [ ] Vérifier que les tests échouent

```bash
npm test tests/unit/availability/slots.test.ts
# Attendu : FAIL "Cannot find module"
```

- [ ] Implémenter `src/lib/availability/slots.ts`

```typescript
import { addMinutes, format, parseISO, isBefore } from 'date-fns'

interface Availability { day_of_week: number; start_time: string; end_time: string }
interface AvailabilityException {
  date: string; unavailable_all_day: boolean
  start_time?: string | null; end_time?: string | null
}
interface ExistingBooking { start_at: string; end_at: string }
export interface Slot { start: string; startISO: string; endISO: string }

interface Options {
  availabilities: Availability[]
  exceptions: AvailabilityException[]
  existingBookings: ExistingBooking[]
  serviceDurationMin: number
  date: Date
}

function timeToMinutes(time: string) {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function generateSlots({ availabilities, exceptions, existingBookings, serviceDurationMin, date }: Options): Slot[] {
  const dayOfWeek = date.getDay()
  const dateStr = format(date, 'yyyy-MM-dd')
  const exception = exceptions.find(e => e.date === dateStr)
  if (exception?.unavailable_all_day) return []
  const avail = availabilities.find(a => a.day_of_week === dayOfWeek)
  if (!avail) return []
  const startTime = exception?.start_time ?? avail.start_time
  const endTime = exception?.end_time ?? avail.end_time
  const startMin = timeToMinutes(startTime)
  const endMin = timeToMinutes(endTime)
  const slots: Slot[] = []
  for (let cur = startMin; cur + serviceDurationMin <= endMin; cur += serviceDurationMin) {
    const slotStart = new Date(date)
    slotStart.setHours(Math.floor(cur / 60), cur % 60, 0, 0)
    const slotEnd = addMinutes(slotStart, serviceDurationMin)
    const hasConflict = existingBookings.some(b => {
      const bStart = parseISO(b.start_at)
      const bEnd = parseISO(b.end_at)
      return isBefore(slotStart, bEnd) && isBefore(bStart, slotEnd)
    })
    if (!hasConflict) slots.push({
      start: format(slotStart, 'HH:mm'),
      startISO: slotStart.toISOString(),
      endISO: slotEnd.toISOString(),
    })
  }
  return slots
}
```

- [ ] Vérifier que les tests passent

```bash
npm test tests/unit/availability/slots.test.ts
# Attendu : 5 PASS
```

- [ ] Commit

```bash
git add src/lib/availability/ tests/unit/availability/
git commit -m "feat: slot generation — TDD, exceptions, conflict detection"
```

---

### Task 6: API routes pour le tunnel

**Files:** `src/app/api/barbers/route.ts`, `src/app/api/slots/route.ts`

- [ ] `src/app/api/barbers/route.ts`

```typescript
import { createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const salonId = req.nextUrl.searchParams.get('salonId')
  if (!salonId) return NextResponse.json([], { status: 400 })
  const admin = createAdminClient()
  const { data } = await admin
    .from('barbers')
    .select('id, bio, photo_url, users(full_name)')
    .eq('salon_id', salonId).eq('is_active', true)
  return NextResponse.json(data ?? [])
}
```

- [ ] `src/app/api/slots/route.ts`

```typescript
import { createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'
import { generateSlots } from '@/lib/availability/slots'
import { parseISO } from 'date-fns'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const barberId = searchParams.get('barberId')
  const date = searchParams.get('date')
  const duration = parseInt(searchParams.get('duration') ?? '30')
  if (!barberId || !date) return NextResponse.json([], { status: 400 })

  const admin = createAdminClient()
  const [{ data: avails }, { data: exceptions }, { data: bookings }] = await Promise.all([
    admin.from('availabilities').select('day_of_week, start_time, end_time').eq('barber_id', barberId),
    admin.from('availability_exceptions').select('date, unavailable_all_day, start_time, end_time').eq('barber_id', barberId).eq('date', date),
    admin.from('bookings').select('start_at, end_at').eq('barber_id', barberId).gte('start_at', `${date}T00:00:00Z`).lte('start_at', `${date}T23:59:59Z`).in('status', ['pending', 'confirmed']),
  ])

  const slots = generateSlots({
    availabilities: avails ?? [],
    exceptions: exceptions ?? [],
    existingBookings: bookings ?? [],
    serviceDurationMin: duration,
    date: parseISO(date),
  })
  return NextResponse.json(slots)
}
```

- [ ] Commit

```bash
git add src/app/api/
git commit -m "feat: API routes — barbers list, slot availability"
```

---

### Task 7: Server Actions — Booking

**Files:** `src/actions/booking.ts`

- [ ] `src/actions/booking.ts`

```typescript
'use server'

import { createClient, createAdminClient } from '@/lib/db/client'
import { getUser } from '@/lib/auth/session'
import { createSumupAuthorize, captureCheckout, cancelAuthorization } from '@/lib/sumup/client'
import { sendEmail } from '@/lib/email/client'
import { bookingCancelledTemplate } from '@/lib/email/templates/booking-cancelled'
import { z } from 'zod'
import { addMinutes, addDays, format } from 'date-fns'
import { fr } from 'date-fns/locale'

const CreateBookingSchema = z.object({
  salonId: z.string().uuid(),
  barberId: z.string().uuid(),
  serviceId: z.string().uuid(),
  startAt: z.string().datetime(),
  guestEmail: z.string().email().optional(),
})

export async function createBooking(input: z.infer<typeof CreateBookingSchema>) {
  const parsed = CreateBookingSchema.safeParse(input)
  if (!parsed.success) return { error: 'Données invalides' }

  const admin = createAdminClient()
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()

  const { data: service } = await admin.from('services')
    .select('duration_min, price_cents').eq('id', parsed.data.serviceId).single()
  if (!service) return { error: 'Service introuvable' }

  const startAt = new Date(parsed.data.startAt)
  const endAt = addMinutes(startAt, service.duration_min)

  // Créer d'abord le checkout SumUp (avant d'insérer le booking)
  const tempRef = `booking_${Date.now()}`
  let sumupCheckout: any
  try {
    sumupCheckout = await createSumupAuthorize({
      amount: service.price_cents,
      currency: 'EUR',
      checkoutReference: tempRef,
    })
  } catch (e: any) {
    return { error: `SumUp indisponible : ${e.message}` }
  }

  const { data: booking, error } = await admin.from('bookings').insert({
    salon_id: parsed.data.salonId,
    client_id: session?.user.id ?? null,
    barber_id: parsed.data.barberId,
    service_id: parsed.data.serviceId,
    guest_email: session ? null : (parsed.data.guestEmail ?? null),
    start_at: startAt.toISOString(),
    end_at: endAt.toISOString(),
    status: 'pending',
    sumup_checkout_id: sumupCheckout.id,
    sumup_authorized_amount_cents: service.price_cents,
    lock_expires_at: addMinutes(new Date(), 10).toISOString(),
  }).select().single()

  if (error) {
    if (error.code === '23505') return { error: 'Créneau déjà pris' }
    return { error: 'Erreur lors de la réservation' }
  }

  return { booking }
}

export async function cancelBooking(bookingId: string, reason?: string) {
  const user = await getUser()
  if (!user) return { error: 'Non authentifié' }
  const admin = createAdminClient()

  const { data: booking } = await admin.from('bookings')
    .select('*, users(full_name, email), barbers(users(full_name)), services(name)')
    .eq('id', bookingId).single()
  if (!booking) return { error: 'Réservation introuvable' }

  const isOwner = booking.client_id === user.id
  const isStaff = user.roles.some((r: string) => ['barber', 'owner'].includes(r))
  if (!isOwner && !isStaff) return { error: 'Non autorisé' }

  // Libérer l'autorisation SumUp
  if (booking.sumup_checkout_id) {
    await cancelAuthorization(booking.sumup_checkout_id).catch(console.error)
  }

  await admin.from('bookings').update({
    status: 'cancelled',
    cancellation_reason: reason ?? null,
    cancelled_by: user.id,
  }).eq('id', bookingId)

  // Notifier le client par email
  const email = booking.users?.email ?? booking.guest_email
  if (email) {
    const startAt = new Date(booking.start_at)
    const { subject, html } = bookingCancelledTemplate({
      clientName: booking.users?.full_name ?? 'Client',
      barberName: (booking.barbers as any)?.users?.full_name ?? 'Coiffeur',
      serviceName: (booking.services as any)?.name ?? '',
      date: format(startAt, 'd MMMM yyyy', { locale: fr }),
      time: format(startAt, 'HH:mm'),
    })
    await sendEmail({ to: { email }, subject, htmlContent: html }).catch(console.error)
  }

  return { success: true }
}

export async function completeBooking(bookingId: string) {
  const admin = createAdminClient()
  const { error } = await admin.from('bookings')
    .update({ status: 'completed' })
    .eq('id', bookingId).eq('status', 'confirmed')
  if (error) return { error: 'Erreur' }

  // Annuler l'autorisation SumUp (RDV honoré = pas de débit)
  const { data: booking } = await admin.from('bookings')
    .select('sumup_checkout_id, client_id, salon_id').eq('id', bookingId).single()
  if (booking?.sumup_checkout_id) {
    await cancelAuthorization(booking.sumup_checkout_id).catch(console.error)
  }

  // Attribuer un tampon fidélité (idempotent via loyalty_stamp_events)
  if (booking?.client_id) {
    const { data: existing } = await admin.from('loyalty_stamp_events')
      .select('id').eq('booking_id', bookingId).single()
    if (!existing) {
      // Upsert loyalty_card
      await admin.from('loyalty_cards')
        .upsert({ client_id: booking.client_id, salon_id: booking.salon_id }, { onConflict: 'client_id,salon_id' })
      const { data: card } = await admin.from('loyalty_cards')
        .select('id, stamp_count, total_visits')
        .eq('client_id', booking.client_id).eq('salon_id', booking.salon_id).single()
      if (card) {
        await admin.from('loyalty_cards').update({
          stamp_count: card.stamp_count + 1,
          total_visits: card.total_visits + 1,
        }).eq('id', card.id)
        await admin.from('loyalty_stamp_events').insert({
          booking_id: bookingId,
          loyalty_card_id: card.id,
        })
      }
    }
  }

  return { success: true }
}

export async function triggerNoShow(bookingId: string) {
  const admin = createAdminClient()
  const { data: booking } = await admin.from('bookings')
    .select('sumup_checkout_id').eq('id', bookingId).single()
  if (!booking?.sumup_checkout_id) return { error: 'Pas d\'empreinte SumUp' }

  try {
    await captureCheckout(booking.sumup_checkout_id)
    await admin.from('bookings').update({ status: 'no_show' }).eq('id', bookingId)
    return { success: true }
  } catch (err: any) {
    await admin.from('bookings').update({ status: 'no_show_failed' }).eq('id', bookingId)
    return { error: `Capture SumUp échouée : ${err.message}` }
  }
}
```

- [ ] Commit

```bash
git add src/actions/booking.ts
git commit -m "feat: booking actions — create with SumUp, cancel+email, complete+stamp, no-show"
```

---

### Task 8: SumUp client (TDD) + webhook

**Files:** `src/lib/sumup/client.ts`, `src/app/api/webhooks/sumup/route.ts`, `tests/unit/sumup/client.test.ts`

- [ ] Tests

```typescript
// tests/unit/sumup/client.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockFetch = vi.fn()
global.fetch = mockFetch
beforeEach(() => mockFetch.mockReset())

describe('createSumupAuthorize', () => {
  it('calls SumUp checkouts endpoint', async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'chk_123' }) })
    const { createSumupAuthorize } = await import('@/lib/sumup/client')
    const result = await createSumupAuthorize({ amount: 2500, currency: 'EUR', checkoutReference: 'ref' })
    expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('/checkouts'), expect.any(Object))
    expect(result.id).toBe('chk_123')
  })

  it('throws on API error', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, json: async () => ({ message: 'Unauthorized' }) })
    const { createSumupAuthorize } = await import('@/lib/sumup/client')
    await expect(createSumupAuthorize({ amount: 100, currency: 'EUR', checkoutReference: 'ref' }))
      .rejects.toThrow('SumUp error')
  })
})
```

- [ ] Vérifier FAIL : `npm test tests/unit/sumup/client.test.ts`

- [ ] `src/lib/sumup/client.ts`

```typescript
const BASE = 'https://api.sumup.com/v0.1'

function headers() {
  return { 'Authorization': `Bearer ${process.env.SUMUP_API_KEY}`, 'Content-Type': 'application/json' }
}

async function req(path: string, options: RequestInit) {
  const res = await fetch(`${BASE}${path}`, { ...options, headers: headers() })
  const json = await res.json()
  if (!res.ok) throw new Error(`SumUp error: ${json.message ?? res.status}`)
  return json
}

export const createSumupAuthorize = ({ amount, currency, checkoutReference }: {
  amount: number; currency: string; checkoutReference: string
}) => req('/checkouts', {
  method: 'POST',
  body: JSON.stringify({
    checkout_reference: checkoutReference,
    amount: amount / 100,
    currency,
    purpose: 'AUTHORIZE',
    merchant_code: process.env.SUMUP_MERCHANT_CODE,
  }),
})

export const captureCheckout = (checkoutId: string) =>
  req(`/checkouts/${checkoutId}`, { method: 'PUT', body: JSON.stringify({ status: 'CAPTURE' }) })

export const cancelAuthorization = (checkoutId: string) =>
  req(`/checkouts/${checkoutId}/cancel`, { method: 'PUT', body: JSON.stringify({}) })
```

- [ ] Vérifier PASS : `npm test tests/unit/sumup/client.test.ts`

- [ ] `src/app/api/webhooks/sumup/route.ts`

```typescript
import { createAdminClient } from '@/lib/db/client'
import { sendEmail } from '@/lib/email/client'
import { bookingConfirmationTemplate } from '@/lib/email/templates/booking-confirmation'
import { NextRequest, NextResponse } from 'next/server'
import { addDays, format } from 'date-fns'
import { fr } from 'date-fns/locale'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { checkout_reference: bookingId, status, id: checkoutId } = body
  if (!bookingId) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })

  const admin = createAdminClient()

  if (status === 'AUTHORIZED') {
    await admin.from('bookings').update({
      status: 'confirmed',
      sumup_checkout_id: checkoutId,
      sumup_auth_expires_at: addDays(new Date(), 7).toISOString(),
    }).eq('id', bookingId)

    // Email de confirmation
    const { data: booking } = await admin.from('bookings')
      .select('*, users(full_name, email), barbers(users(full_name)), services(name), guest_email, start_at')
      .eq('id', bookingId).single()
    if (booking) {
      const email = (booking.users as any)?.email ?? booking.guest_email
      if (email) {
        const startAt = new Date(booking.start_at)
        const { subject, html } = bookingConfirmationTemplate({
          clientName: (booking.users as any)?.full_name ?? 'Client',
          barberName: (booking.barbers as any)?.users?.full_name ?? 'Coiffeur',
          serviceName: (booking.services as any)?.name ?? '',
          date: format(startAt, 'd MMMM yyyy', { locale: fr }),
          time: format(startAt, 'HH:mm'),
        })
        await sendEmail({ to: { email }, subject, htmlContent: html }).catch(console.error)
      }
    }
  } else if (status === 'FAILED') {
    await admin.from('bookings').delete().eq('id', bookingId).eq('status', 'pending')
  }

  return NextResponse.json({ received: true })
}
```

- [ ] Commit

```bash
git add src/lib/sumup/ src/app/api/webhooks/sumup/ tests/unit/sumup/
git commit -m "feat: sumup client TDD + webhook handler + confirmation email"
```

---

### Task 9: Tunnel UI — tous les composants

**Files:** `src/components/BookingTunnel.tsx` + tous les `_components/`

- [ ] `src/components/BookingTunnel.tsx`

```typescript
'use client'
import { useState } from 'react'
import BarberStep from '@/app/(public)/booking/_components/BarberStep'
import ServiceStep from '@/app/(public)/booking/_components/ServiceStep'
import SlotStep from '@/app/(public)/booking/_components/SlotStep'
import AuthStep from '@/app/(public)/booking/_components/AuthStep'
import PaymentStep from '@/app/(public)/booking/_components/PaymentStep'
import ConfirmationStep from '@/app/(public)/booking/_components/ConfirmationStep'

export interface BookingState {
  barberId?: string; barberName?: string
  serviceId?: string; serviceName?: string
  serviceDurationMin?: number; servicePriceCents?: number
  slotStart?: string; bookingId?: string; sumupCheckoutId?: string
  guestEmail?: string
}

const STEPS = ['Coiffeur', 'Prestation', 'Créneau', 'Connexion', 'Paiement', 'Confirmation']

export default function BookingTunnel({ salonId }: { salonId: string }) {
  const [step, setStep] = useState(0)
  const [state, setState] = useState<BookingState>({})
  const next = (update: Partial<BookingState>) => {
    setState(p => ({ ...p, ...update }))
    setStep(p => p + 1)
  }
  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <div className="flex items-center gap-1 mb-8">
        {STEPS.map((label, i) => (
          <div key={i} className="flex items-center gap-1 flex-1">
            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium
              ${i < step ? 'bg-green-500 text-white' : i === step ? 'bg-black text-white' : 'bg-gray-200 text-gray-500'}`}>
              {i + 1}
            </div>
            {i < STEPS.length - 1 && <div className={`flex-1 h-0.5 ${i < step ? 'bg-green-500' : 'bg-gray-200'}`} />}
          </div>
        ))}
      </div>
      {step === 0 && <BarberStep salonId={salonId} onNext={next} />}
      {step === 1 && <ServiceStep barberId={state.barberId!} onNext={next} />}
      {step === 2 && <SlotStep barberId={state.barberId!} serviceDurationMin={state.serviceDurationMin!} salonId={salonId} state={state} onNext={next} />}
      {step === 3 && <AuthStep state={state} onNext={next} />}
      {step === 4 && <PaymentStep bookingId={state.bookingId!} sumupCheckoutId={state.sumupCheckoutId!} onNext={next} />}
      {step === 5 && <ConfirmationStep state={state} />}
    </div>
  )
}
```

- [ ] `src/app/(public)/booking/_components/BarberStep.tsx`

```typescript
'use client'
import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { BookingState } from '@/components/BookingTunnel'

export default function BarberStep({ salonId, onNext }: { salonId: string; onNext: (u: Partial<BookingState>) => void }) {
  const [barbers, setBarbers] = useState<any[]>([])
  useEffect(() => { fetch(`/api/barbers?salonId=${salonId}`).then(r => r.json()).then(setBarbers) }, [salonId])
  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Choisir un coiffeur</h2>
      <div className="grid gap-3">
        {barbers.map(b => (
          <Card key={b.id} className="p-4 cursor-pointer hover:border-black transition-colors"
            onClick={() => onNext({ barberId: b.id, barberName: b.users?.full_name ?? 'Coiffeur' })}>
            <div className="flex items-center gap-3">
              {b.photo_url && <img src={b.photo_url} alt="" className="w-12 h-12 rounded-full object-cover" />}
              <div>
                <p className="font-medium">{b.users?.full_name}</p>
                {b.bio && <p className="text-sm text-gray-500">{b.bio}</p>}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
```

- [ ] `src/app/(public)/booking/_components/ServiceStep.tsx`

```typescript
'use client'
import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import type { BookingState } from '@/components/BookingTunnel'

export default function ServiceStep({ barberId, onNext }: { barberId: string; onNext: (u: Partial<BookingState>) => void }) {
  const [services, setServices] = useState<any[]>([])
  useEffect(() => {
    fetch(`/api/barbers?barberId=${barberId}&services=1`).then(r => r.json()).then(setServices)
  }, [barberId])
  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Choisir une prestation</h2>
      <div className="grid gap-3">
        {services.map(s => (
          <Card key={s.id} className="p-4 cursor-pointer hover:border-black transition-colors"
            onClick={() => onNext({ serviceId: s.id, serviceName: s.name, serviceDurationMin: s.duration_min, servicePriceCents: s.price_cents })}>
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium">{s.name}</p>
                <p className="text-sm text-gray-500">{s.duration_min} min</p>
              </div>
              <p className="font-semibold">{(s.price_cents / 100).toFixed(2)} €</p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
```

> Ajouter dans `/api/barbers/route.ts` : si `barberId` + `services=1` → retourner `barber_services > services`.

- [ ] `src/app/(public)/booking/_components/SlotStep.tsx`

```typescript
'use client'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { createBooking } from '@/actions/booking'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import type { BookingState } from '@/components/BookingTunnel'

export default function SlotStep({ barberId, serviceDurationMin, salonId, state, onNext }: {
  barberId: string; serviceDurationMin: number; salonId: string
  state: BookingState; onNext: (u: Partial<BookingState>) => void
}) {
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [slots, setSlots] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch(`/api/slots?barberId=${barberId}&date=${selectedDate}&duration=${serviceDurationMin}`)
      .then(r => r.json()).then(setSlots)
  }, [barberId, selectedDate, serviceDurationMin])

  const selectSlot = async (slot: any) => {
    setLoading(true)
    const result = await createBooking({
      salonId, barberId, serviceId: state.serviceId!,
      startAt: slot.startISO, guestEmail: state.guestEmail,
    })
    setLoading(false)
    if (result.error) { alert(result.error); return }
    onNext({ slotStart: slot.startISO, bookingId: result.booking?.id, sumupCheckoutId: result.booking?.sumup_checkout_id })
  }

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Choisir un créneau</h2>
      <input type="date" value={selectedDate} min={format(new Date(), 'yyyy-MM-dd')}
        onChange={e => setSelectedDate(e.target.value)}
        className="border rounded px-3 py-2 mb-4 block" />
      {slots.length === 0 && <p className="text-gray-500">Aucun créneau disponible ce jour.</p>}
      <div className="grid grid-cols-4 gap-2">
        {slots.map(s => (
          <Button key={s.startISO} variant="outline" onClick={() => selectSlot(s)} disabled={loading}>
            {s.start}
          </Button>
        ))}
      </div>
    </div>
  )
}
```

- [ ] `src/app/(public)/booking/_components/AuthStep.tsx`

```typescript
'use client'
import { useState } from 'react'
import { createClient } from '@/lib/db/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { BookingState } from '@/components/BookingTunnel'

export default function AuthStep({ state, onNext }: { state: BookingState; onNext: (u: Partial<BookingState>) => void }) {
  const [guestEmail, setGuestEmail] = useState('')
  const [smsOptIn, setSmsOptIn] = useState(false)

  const loginWithGoogle = async () => {
    const { createClient: createBrowserClient } = await import('@supabase/ssr')
    // On utilise le client browser ici (seul endroit où c'est justifié)
    window.location.href = `/api/auth/google?next=/booking`
  }

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Identification</h2>
      <Button className="w-full mb-4" onClick={loginWithGoogle}>
        Continuer avec Google
      </Button>
      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
        <div className="relative flex justify-center text-sm"><span className="bg-white px-2 text-gray-500">ou</span></div>
      </div>
      <div className="space-y-3">
        <div>
          <Label htmlFor="guest-email">Email (réservation sans compte)</Label>
          <Input id="guest-email" type="email" placeholder="votre@email.fr"
            value={guestEmail} onChange={e => setGuestEmail(e.target.value)} />
          <p className="text-xs text-gray-400 mt-1">Sans compte, les tampons fidélité ne sont pas cumulés.</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={smsOptIn} onChange={e => setSmsOptIn(e.target.checked)} />
          Recevoir un rappel SMS la veille du rendez-vous
        </label>
        <Button className="w-full" onClick={() => onNext({ guestEmail })}
          disabled={!guestEmail}>
          Continuer sans compte
        </Button>
      </div>
    </div>
  )
}
```

- [ ] `src/app/(public)/booking/_components/PaymentStep.tsx`

```typescript
'use client'
import { useEffect } from 'react'

declare global { interface Window { SumUpCard: any } }

export default function PaymentStep({ bookingId, sumupCheckoutId, onNext }: {
  bookingId: string; sumupCheckoutId: string; onNext: (u: {}) => void
}) {
  useEffect(() => {
    const script = document.createElement('script')
    script.src = 'https://gateway.sumup.com/gateway/ecom/card/v2/sdk.js'
    script.onload = () => {
      window.SumUpCard.mount({
        checkoutId: sumupCheckoutId, // ← ID SumUp, pas le booking UUID
        onSuccess: () => onNext({}),
        onError: (err: any) => console.error('SumUp error:', err),
      })
    }
    document.body.appendChild(script)
    return () => { document.body.removeChild(script) }
  }, [sumupCheckoutId])

  return (
    <div>
      <h2 className="text-xl font-semibold mb-2">Sécurisation du créneau</h2>
      <p className="text-sm text-gray-500 mb-4">
        Aucun débit immédiat. Une empreinte bancaire est prise pour garantir votre RDV.
        Elle est libérée automatiquement après votre passage.
      </p>
      <div id="sumup-card" />
    </div>
  )
}
```

- [ ] `src/app/(public)/booking/_components/ConfirmationStep.tsx`

```typescript
import type { BookingState } from '@/components/BookingTunnel'
import { format } from 'date-fns'
import { fr } from 'date-fns/locale'

export default function ConfirmationStep({ state }: { state: BookingState }) {
  const startAt = state.slotStart ? new Date(state.slotStart) : null
  return (
    <div className="text-center py-8">
      <div className="text-5xl mb-4">✂️</div>
      <h2 className="text-2xl font-bold mb-2">Réservation confirmée !</h2>
      {startAt && (
        <p className="text-gray-600">
          {state.serviceName} avec {state.barberName}<br />
          {format(startAt, "EEEE d MMMM 'à' HH:mm", { locale: fr })}
        </p>
      )}
      <p className="text-sm text-gray-400 mt-4">Un email de confirmation vous a été envoyé.</p>
    </div>
  )
}
```

- [ ] `src/app/(public)/booking/page.tsx`

```typescript
import BookingTunnel from '@/components/BookingTunnel'
import { createAdminClient } from '@/lib/db/client'

export default async function BookingPage() {
  const admin = createAdminClient()
  const { data: salon } = await admin.from('salons').select('id, name').limit(1).single()
  if (!salon) return <div className="p-8 text-center">Salon introuvable</div>
  return <main><BookingTunnel salonId={salon.id} /></main>
}
```

- [ ] Commit

```bash
git add src/components/BookingTunnel.tsx src/app/(public)/booking/
git commit -m "feat: booking tunnel UI — all 6 steps, SumUp checkout ID fix"
```

---

## Chunk 3: Dashboards

### Task 10: Dashboard coiffeur

**Files:** `src/app/(barber)/layout.tsx`, `src/app/(barber)/dashboard/page.tsx`, `src/components/AgendaWeekView.tsx`, `src/app/(barber)/availability/page.tsx`, `src/actions/availability.ts`

- [ ] `src/app/(barber)/layout.tsx`

```typescript
import { requireRole } from '@/lib/auth/session'

export default async function BarberLayout({ children }: { children: React.ReactNode }) {
  await requireRole('barber')
  return <>{children}</>
}
```

- [ ] `src/app/(barber)/dashboard/page.tsx`

```typescript
import { getUser } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/db/client'
import AgendaWeekView from '@/components/AgendaWeekView'
import { startOfWeek, endOfWeek } from 'date-fns'

export default async function BarberDashboard() {
  const user = await getUser()
  const admin = createAdminClient()
  const { data: barber } = await admin.from('barbers').select('id').eq('user_id', user!.id).single()
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
  const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 })
  const { data: bookings } = await admin.from('bookings')
    .select('*, services(name, duration_min), users(full_name, phone)')
    .eq('barber_id', barber!.id)
    .gte('start_at', weekStart.toISOString())
    .lte('start_at', weekEnd.toISOString())
    .in('status', ['confirmed', 'completed', 'no_show', 'no_show_failed'])
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold mb-6">Mon agenda</h1>
      <AgendaWeekView bookings={bookings ?? []} />
    </main>
  )
}
```

- [ ] `src/components/AgendaWeekView.tsx`

```typescript
'use client'
import { format, addDays, startOfWeek, isSameDay } from 'date-fns'
import { fr } from 'date-fns/locale'
import { Button } from '@/components/ui/button'
import { completeBooking, triggerNoShow } from '@/actions/booking'
import { useTransition } from 'react'
import type { Booking } from '@/lib/db/types'

const STATUS_COLORS: Record<string, string> = {
  confirmed: 'bg-blue-100 border-blue-300',
  completed: 'bg-green-100 border-green-300',
  no_show: 'bg-red-100 border-red-300',
  no_show_failed: 'bg-orange-100 border-orange-300',
}

export default function AgendaWeekView({ bookings }: { bookings: any[] }) {
  const [isPending, startTransition] = useTransition()
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  return (
    <div className="grid grid-cols-7 gap-2 overflow-x-auto">
      {days.map(day => (
        <div key={day.toISOString()} className="min-w-32">
          <div className="text-xs font-medium text-center py-2 bg-gray-50 rounded-t capitalize">
            {format(day, 'EEE d', { locale: fr })}
          </div>
          <div className="space-y-2 mt-2">
            {bookings
              .filter(b => isSameDay(new Date(b.start_at), day))
              .sort((a, b) => a.start_at.localeCompare(b.start_at))
              .map(booking => (
                <div key={booking.id}
                  className={`p-2 rounded border text-xs ${STATUS_COLORS[booking.status] ?? 'bg-gray-100'}`}>
                  <p className="font-medium">{format(new Date(booking.start_at), 'HH:mm')}</p>
                  <p>{booking.users?.full_name ?? booking.guest_email ?? 'Guest'}</p>
                  <p className="text-gray-500">{booking.services?.name}</p>
                  {booking.status === 'no_show_failed' && (
                    <p className="text-orange-600 font-medium">⚠️ Capture SumUp échouée</p>
                  )}
                  {booking.status === 'confirmed' && (
                    <div className="flex gap-1 mt-1 flex-wrap">
                      <Button size="sm" variant="outline" className="text-xs h-6"
                        disabled={isPending}
                        onClick={() => startTransition(() => completeBooking(booking.id))}>
                        Terminé
                      </Button>
                      <Button size="sm" variant="destructive" className="text-xs h-6"
                        disabled={isPending}
                        onClick={() => startTransition(() => triggerNoShow(booking.id))}>
                        No-show
                      </Button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  )
}
```

- [ ] `src/actions/availability.ts`

```typescript
'use server'
import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import { z } from 'zod'

const AvailSchema = z.object({
  day_of_week: z.number().int().min(0).max(6),
  start_time: z.string().regex(/^\d{2}:\d{2}$/),
  end_time: z.string().regex(/^\d{2}:\d{2}$/),
})

export async function upsertAvailability(barberId: string, data: z.infer<typeof AvailSchema>) {
  await requireRole('barber')
  const parsed = AvailSchema.safeParse(data)
  if (!parsed.success) return { error: 'Données invalides' }
  const admin = createAdminClient()
  await admin.from('availabilities').delete()
    .eq('barber_id', barberId).eq('day_of_week', data.day_of_week)
  const { error } = await admin.from('availabilities').insert({ barber_id: barberId, ...parsed.data })
  return error ? { error: error.message } : { success: true }
}

export async function upsertException(barberId: string, data: {
  date: string; unavailable_all_day: boolean; start_time?: string; end_time?: string; note?: string
}) {
  await requireRole('barber')
  const admin = createAdminClient()
  await admin.from('availability_exceptions').delete().eq('barber_id', barberId).eq('date', data.date)
  const { error } = await admin.from('availability_exceptions').insert({ barber_id: barberId, ...data })
  return error ? { error: error.message } : { success: true }
}
```

- [ ] `src/app/(barber)/availability/page.tsx`

```typescript
import { getUser } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/db/client'
import AvailabilityCalendar from '@/components/AvailabilityCalendar'

export default async function AvailabilityPage() {
  const user = await getUser()
  const admin = createAdminClient()
  const { data: barber } = await admin.from('barbers').select('id').eq('user_id', user!.id).single()
  const [{ data: avails }, { data: exceptions }] = await Promise.all([
    admin.from('availabilities').select('*').eq('barber_id', barber!.id),
    admin.from('availability_exceptions').select('*').eq('barber_id', barber!.id).gte('date', new Date().toISOString().slice(0, 10)),
  ])
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold mb-6">Mes disponibilités</h1>
      <AvailabilityCalendar barberId={barber!.id} availabilities={avails ?? []} exceptions={exceptions ?? []} />
    </main>
  )
}
```

- [ ] `src/components/AvailabilityCalendar.tsx` — interface pour gérer les horaires par jour et les exceptions

```typescript
'use client'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { upsertAvailability, upsertException } from '@/actions/availability'

const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

export default function AvailabilityCalendar({ barberId, availabilities, exceptions }: {
  barberId: string; availabilities: any[]; exceptions: any[]
}) {
  const [isPending, startTransition] = useTransition()
  const [times, setTimes] = useState<Record<number, { start: string; end: string }>>(
    Object.fromEntries(availabilities.map(a => [a.day_of_week, { start: a.start_time, end: a.end_time }]))
  )

  return (
    <div className="space-y-8">
      <section>
        <h2 className="font-semibold mb-3">Horaires hebdomadaires</h2>
        <div className="space-y-2">
          {[1, 2, 3, 4, 5, 6, 0].map(day => (
            <div key={day} className="flex items-center gap-3">
              <span className="w-24 text-sm">{DAYS[day]}</span>
              <Input type="time" className="w-28" value={times[day]?.start ?? ''}
                onChange={e => setTimes(p => ({ ...p, [day]: { ...p[day], start: e.target.value } }))} />
              <span className="text-gray-400">→</span>
              <Input type="time" className="w-28" value={times[day]?.end ?? ''}
                onChange={e => setTimes(p => ({ ...p, [day]: { ...p[day], end: e.target.value } }))} />
              <Button size="sm" disabled={isPending} onClick={() => startTransition(async () => {
                if (times[day]?.start && times[day]?.end) {
                  await upsertAvailability(barberId, { day_of_week: day, start_time: times[day].start, end_time: times[day].end })
                }
              })}>Enregistrer</Button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
```

- [ ] Commit

```bash
git add src/app/(barber)/ src/components/AgendaWeekView.tsx \
  src/components/AvailabilityCalendar.tsx src/actions/availability.ts
git commit -m "feat: barber dashboard — 7-day agenda, availability management"
```

---

### Task 11: Dashboard admin

**Files:** `src/app/(admin)/layout.tsx`, pages, `src/actions/admin.ts`

- [ ] `src/app/(admin)/layout.tsx`

```typescript
import { requireRole } from '@/lib/auth/session'
import Link from 'next/link'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole('owner')
  return (
    <div className="flex min-h-screen">
      <nav className="w-48 bg-gray-900 text-white p-4 shrink-0">
        <p className="font-bold mb-6">Admin</p>
        <ul className="space-y-2 text-sm">
          {[['Vue globale', '/admin/dashboard'], ['Coiffeurs', '/admin/barbers'],
            ['Prestations', '/admin/services'], ['Fidélité', '/admin/loyalty-rewards'],
            ['Paramètres', '/admin/settings']].map(([label, href]) => (
            <li key={href}><Link href={href} className="hover:text-gray-300">{label}</Link></li>
          ))}
        </ul>
      </nav>
      <main className="flex-1 p-6">{children}</main>
    </div>
  )
}
```

- [ ] `src/actions/admin.ts`

```typescript
'use server'
import { createAdminClient } from '@/lib/db/client'
import { requireRole } from '@/lib/auth/session'
import { z } from 'zod'

export async function upsertBarber(salonId: string, data: { userId: string; bio?: string; photoUrl?: string }) {
  await requireRole('owner')
  const admin = createAdminClient()
  const { error } = await admin.from('barbers').upsert({
    user_id: data.userId, salon_id: salonId,
    bio: data.bio ?? null, photo_url: data.photoUrl ?? null, is_active: true,
  }, { onConflict: 'user_id,salon_id' })
  if (error) return { error: error.message }
  // Ajouter le rôle 'barber' à l'utilisateur
  const { data: user } = await admin.from('users').select('roles').eq('id', data.userId).single()
  if (user && !user.roles.includes('barber')) {
    await admin.from('users').update({ roles: [...user.roles, 'barber'] }).eq('id', data.userId)
  }
  return { success: true }
}

export async function deactivateBarber(barberId: string) {
  await requireRole('owner')
  const admin = createAdminClient()
  const { error } = await admin.from('barbers').update({ is_active: false }).eq('id', barberId)
  return error ? { error: error.message } : { success: true }
}

const ServiceSchema = z.object({ name: z.string().min(1), durationMin: z.number().int().positive(), priceCents: z.number().int().positive() })

export async function upsertService(salonId: string, serviceId: string | null, data: z.infer<typeof ServiceSchema>) {
  await requireRole('owner')
  const parsed = ServiceSchema.safeParse(data)
  if (!parsed.success) return { error: 'Données invalides' }
  const admin = createAdminClient()
  const payload = { salon_id: salonId, name: parsed.data.name, duration_min: parsed.data.durationMin, price_cents: parsed.data.priceCents, is_active: true }
  const { error } = serviceId
    ? await admin.from('services').update(payload).eq('id', serviceId)
    : await admin.from('services').insert(payload)
  return error ? { error: error.message } : { success: true }
}

export async function upsertLoyaltyReward(salonId: string, rewardId: string | null, data: { stampsRequired: number; rewardDescription: string }) {
  await requireRole('owner')
  const admin = createAdminClient()
  const payload = { salon_id: salonId, stamps_required: data.stampsRequired, reward_description: data.rewardDescription, is_active: true }
  const { error } = rewardId
    ? await admin.from('loyalty_rewards').update(payload).eq('id', rewardId)
    : await admin.from('loyalty_rewards').insert(payload)
  return error ? { error: error.message } : { success: true }
}

export async function updateSalonSettings(salonId: string, cancellationWindowHours: number) {
  await requireRole('owner')
  const admin = createAdminClient()
  const { error } = await admin.from('salons').update({ cancellation_window_hours: cancellationWindowHours }).eq('id', salonId)
  return error ? { error: error.message } : { success: true }
}
```

- [ ] `src/app/(admin)/barbers/page.tsx` — liste + formulaire ajout

```typescript
import { createAdminClient } from '@/lib/db/client'
import { upsertBarber, deactivateBarber } from '@/actions/admin'

export default async function AdminBarbersPage() {
  const admin = createAdminClient()
  const { data: salon } = await admin.from('salons').select('id').limit(1).single()
  const { data: barbers } = await admin.from('barbers')
    .select('id, is_active, bio, users(id, full_name, email)').eq('salon_id', salon!.id)
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Coiffeurs</h1>
      <div className="space-y-3">
        {barbers?.map(b => (
          <div key={b.id} className="flex items-center justify-between p-4 border rounded">
            <div>
              <p className="font-medium">{(b.users as any)?.full_name}</p>
              <p className="text-sm text-gray-500">{(b.users as any)?.email}</p>
            </div>
            <form action={async () => { 'use server'; await deactivateBarber(b.id) }}>
              <button type="submit" className="text-sm text-red-500" disabled={!b.is_active}>
                {b.is_active ? 'Désactiver' : 'Inactif'}
              </button>
            </form>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] `src/app/(admin)/loyalty-rewards/page.tsx`

```typescript
import { createAdminClient } from '@/lib/db/client'

export default async function LoyaltyRewardsPage() {
  const admin = createAdminClient()
  const { data: salon } = await admin.from('salons').select('id').limit(1).single()
  const { data: rewards } = await admin.from('loyalty_rewards').select('*').eq('salon_id', salon!.id)
  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Récompenses fidélité</h1>
      <div className="space-y-3 mb-6">
        {rewards?.map(r => (
          <div key={r.id} className="flex justify-between p-4 border rounded">
            <div>
              <p className="font-medium">{r.reward_description}</p>
              <p className="text-sm text-gray-500">{r.stamps_required} tampons requis</p>
            </div>
          </div>
        ))}
      </div>
      {/* Formulaire ajout : voir upsertLoyaltyReward action */}
    </div>
  )
}
```

- [ ] Commit

```bash
git add src/app/(admin)/ src/actions/admin.ts
git commit -m "feat: admin dashboard — barbers, services, loyalty rewards, salon settings"
```

---

## Chunk 4: Fidélité, Email, SMS, Crons

### Task 12: Email — client et templates

**Files:** `src/lib/email/client.ts`, `src/lib/email/templates/*.ts`

- [ ] `src/lib/email/client.ts`

```typescript
interface SendEmailOptions {
  to: { email: string; name?: string }
  subject: string
  htmlContent: string
}

export async function sendEmail({ to, subject, htmlContent }: SendEmailOptions) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY!, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: process.env.BREVO_EMAIL_SENDER_NAME ?? 'Le Salon', email: process.env.BREVO_EMAIL_SENDER! },
      to: [to], subject, htmlContent,
    }),
  })
  if (!res.ok) { const e = await res.json(); throw new Error(`Brevo: ${e.message}`) }
  return res.json()
}
```

- [ ] `src/lib/email/templates/booking-confirmation.ts`

```typescript
export function bookingConfirmationTemplate(p: { clientName: string; barberName: string; serviceName: string; date: string; time: string }) {
  return {
    subject: `Réservation confirmée — ${p.date} à ${p.time}`,
    html: `<h2>Votre réservation est confirmée ✂️</h2><p>Bonjour ${p.clientName},</p><ul><li><strong>Coiffeur :</strong> ${p.barberName}</li><li><strong>Prestation :</strong> ${p.serviceName}</li><li><strong>Date :</strong> ${p.date} à ${p.time}</li></ul><p>À bientôt !</p>`,
  }
}
```

- [ ] `src/lib/email/templates/booking-reminder.ts`

```typescript
export function bookingReminderTemplate(p: { clientName: string; barberName: string; serviceName: string; date: string; time: string }) {
  return {
    subject: `Rappel RDV demain — ${p.time}`,
    html: `<h2>Rappel de votre rendez-vous ✂️</h2><p>Bonjour ${p.clientName},</p><p>N'oubliez pas votre rendez-vous demain :</p><ul><li><strong>Coiffeur :</strong> ${p.barberName}</li><li><strong>Prestation :</strong> ${p.serviceName}</li><li><strong>Date :</strong> ${p.date} à ${p.time}</li></ul><p>À demain !</p>`,
  }
}
```

- [ ] `src/lib/email/templates/booking-cancelled.ts`

```typescript
export function bookingCancelledTemplate(p: { clientName: string; barberName: string; serviceName: string; date: string; time: string }) {
  return {
    subject: `Annulation de votre RDV du ${p.date}`,
    html: `<h2>Votre rendez-vous a été annulé</h2><p>Bonjour ${p.clientName},</p><p>Votre rendez-vous du ${p.date} à ${p.time} avec ${p.barberName} a été annulé.</p><p>Vous pouvez réserver un nouveau créneau sur notre site.</p>`,
  }
}
```

- [ ] Commit

```bash
git add src/lib/email/
git commit -m "feat: email client + confirmation/reminder/cancelled templates"
```

---

### Task 13: SMS connector

**Files:** `src/lib/sms/provider.ts`, `src/lib/sms/brevo.ts`, `src/lib/sms/factory.ts`, `src/app/api/webhooks/sms-delivery/route.ts`, `tests/unit/sms/factory.test.ts`

- [ ] Tests factory

```typescript
// tests/unit/sms/factory.test.ts
import { describe, it, expect, vi } from 'vitest'

describe('getSmsProvider', () => {
  it('returns BrevoSmsProvider when SMS_PROVIDER=brevo', async () => {
    vi.stubEnv('SMS_PROVIDER', 'brevo')
    vi.resetModules()
    const { getSmsProvider } = await import('@/lib/sms/factory')
    expect(getSmsProvider().constructor.name).toBe('BrevoSmsProvider')
    vi.unstubAllEnvs()
  })
  it('throws for unknown provider', async () => {
    vi.stubEnv('SMS_PROVIDER', 'unknown')
    vi.resetModules()
    const { getSmsProvider } = await import('@/lib/sms/factory')
    expect(() => getSmsProvider()).toThrow('Provider SMS inconnu')
    vi.unstubAllEnvs()
  })
})
```

- [ ] Vérifier FAIL : `npm test tests/unit/sms/factory.test.ts`

- [ ] `src/lib/sms/provider.ts`

```typescript
export interface ISmsProvider {
  sendSms(to: string, message: string): Promise<{ success: boolean; messageId?: string; error?: string }>
}
```

- [ ] `src/lib/sms/brevo.ts`

```typescript
import type { ISmsProvider } from './provider'
export class BrevoSmsProvider implements ISmsProvider {
  async sendSms(to: string, message: string) {
    const res = await fetch('https://api.brevo.com/v3/transactionalSMS/sms', {
      method: 'POST',
      headers: { 'api-key': process.env.BREVO_SMS_API_KEY!, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: process.env.BREVO_SMS_SENDER ?? 'Salon', recipient: to, content: message, type: 'transactional' }),
    })
    if (!res.ok) { const e = await res.json(); return { success: false, error: e.message } }
    const d = await res.json()
    return { success: true, messageId: String(d.messageId) }
  }
}
```

- [ ] `src/lib/sms/factory.ts`

```typescript
import type { ISmsProvider } from './provider'
import { BrevoSmsProvider } from './brevo'
export function getSmsProvider(): ISmsProvider {
  const p = process.env.SMS_PROVIDER ?? 'brevo'
  if (p === 'brevo') return new BrevoSmsProvider()
  throw new Error(`Provider SMS inconnu : ${p}`)
}
```

- [ ] Vérifier PASS : `npm test tests/unit/sms/factory.test.ts`

- [ ] `src/app/api/webhooks/sms-delivery/route.ts`

```typescript
import { createAdminClient } from '@/lib/db/client'
import { NextRequest, NextResponse } from 'next/server'
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { messageId, status } = body
  if (!messageId) return NextResponse.json({ ok: true })
  const admin = createAdminClient()
  await admin.from('sms_logs').update({ status: status === 'delivered' ? 'delivered' : 'failed' }).eq('message_id', String(messageId))
  return NextResponse.json({ ok: true })
}
```

- [ ] Commit

```bash
git add src/lib/sms/ src/app/api/webhooks/sms-delivery/ tests/unit/sms/
git commit -m "feat: SMS abstraction — ISmsProvider, Brevo impl, delivery webhook"
```

---

### Task 14: Cron jobs Trigger.dev

**Files:** `trigger/trigger.config.ts`, `trigger/jobs/*.ts`

- [ ] Installer Trigger.dev

```bash
npm install @trigger.dev/sdk@latest
npx trigger.dev@latest init
# Choisir : TypeScript, trigger/ comme dossier
```

- [ ] `trigger/trigger.config.ts` (généré par init, vérifier)

```typescript
import { defineConfig } from '@trigger.dev/sdk/v3'
export default defineConfig({
  project: 'your-project-ref', // depuis trigger.dev dashboard
  dirs: ['./trigger/jobs'],
})
```

- [ ] `trigger/jobs/send-reminders.ts`

```typescript
import { schedules } from '@trigger.dev/sdk/v3'
import { createAdminClient } from '../src/lib/db/client'
import { sendEmail } from '../src/lib/email/client'
import { getSmsProvider } from '../src/lib/sms/factory'
import { bookingReminderTemplate } from '../src/lib/email/templates/booking-reminder'
import { createHash } from 'crypto'
import { addDays, startOfDay, endOfDay, format } from 'date-fns'
import { fr } from 'date-fns/locale'

export const sendRemindersJob = schedules.task({
  id: 'send-reminders',
  cron: '0 10 * * *',
  run: async () => {
    const admin = createAdminClient()
    const tomorrow = addDays(new Date(), 1)
    const { data: bookings } = await admin.from('bookings')
      .select('id, start_at, guest_email, sms_reminder_sent, users(full_name, email, phone, sms_opt_in), barbers(users(full_name)), services(name)')
      .eq('status', 'confirmed').eq('sms_reminder_sent', false)
      .gte('start_at', startOfDay(tomorrow).toISOString())
      .lte('start_at', endOfDay(tomorrow).toISOString())

    for (const booking of bookings ?? []) {
      const startAt = new Date(booking.start_at)
      const email = (booking.users as any)?.email ?? booking.guest_email
      const clientName = (booking.users as any)?.full_name ?? 'Client'
      const barberName = (booking.barbers as any)?.users?.full_name ?? 'Votre coiffeur'
      const serviceName = (booking.services as any)?.name ?? ''
      const date = format(startAt, 'd MMMM yyyy', { locale: fr })
      const time = format(startAt, 'HH:mm')

      if (email) {
        const { subject, html } = bookingReminderTemplate({ clientName, barberName, serviceName, date, time })
        await sendEmail({ to: { email }, subject, htmlContent: html }).catch(console.error)
      }

      const phone = (booking.users as any)?.phone
      const smsOptIn = (booking.users as any)?.sms_opt_in
      if (smsOptIn && phone) {
        const sms = getSmsProvider()
        const msg = `Rappel : RDV demain à ${time} avec ${barberName}. À bientôt !`
        const result = await sms.sendSms(phone, msg)
        await admin.from('sms_logs').insert({
          booking_id: booking.id,
          phone_hash: createHash('sha256').update(phone).digest('hex'),
          provider: process.env.SMS_PROVIDER ?? 'brevo',
          message_id: result.messageId,
          status: result.success ? 'sent' : 'failed',
          error: result.error,
        })
      }

      await admin.from('bookings').update({ sms_reminder_sent: true }).eq('id', booking.id)
    }
  },
})
```

- [ ] `trigger/jobs/cleanup-locks.ts`

```typescript
import { schedules } from '@trigger.dev/sdk/v3'
import { createAdminClient } from '../src/lib/db/client'

export const cleanupLocksJob = schedules.task({
  id: 'cleanup-locks',
  cron: '*/5 * * * *',
  run: async () => {
    const admin = createAdminClient()
    await admin.from('bookings').delete()
      .eq('status', 'pending').lt('lock_expires_at', new Date().toISOString())
  },
})
```

- [ ] `trigger/jobs/check-sumup-expiry.ts`

```typescript
import { schedules } from '@trigger.dev/sdk/v3'
import { createAdminClient } from '../src/lib/db/client'
import { addDays } from 'date-fns'

export const checkSumupExpiryJob = schedules.task({
  id: 'check-sumup-expiry',
  cron: '0 9 * * *',
  run: async () => {
    const admin = createAdminClient()
    const { data: expiring } = await admin.from('bookings')
      .select('id, start_at, sumup_auth_expires_at, barbers(salon_id)')
      .eq('status', 'confirmed')
      .lte('sumup_auth_expires_at', addDays(new Date(), 2).toISOString())

    // Marquer dans un champ dédié pour affichage dans le dashboard admin
    for (const b of expiring ?? []) {
      console.warn('SumUp auth expiring soon:', b.id, b.sumup_auth_expires_at)
      // TODO Phase 2 : badge dashboard admin via un flag `sumup_expiry_alert`
    }
  },
})
```

- [ ] Tester les crons en local

```bash
npx trigger.dev@latest dev
# Dans un autre terminal :
npx trigger.dev@latest test send-reminders
npx trigger.dev@latest test cleanup-locks
```

- [ ] Commit

```bash
git add trigger/ && git commit -m "feat: trigger.dev cron jobs — reminders, lock cleanup, sumup expiry"
```

---

### Task 15: Espace client — loyalty

**Files:** `src/app/(client)/layout.tsx`, `src/app/(client)/loyalty/page.tsx`, `src/components/StampCard.tsx`

- [ ] `src/app/(client)/layout.tsx`

```typescript
import { requireRole } from '@/lib/auth/session'
export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  await requireRole('client')
  return <>{children}</>
}
```

- [ ] `src/components/StampCard.tsx`

```typescript
import { Badge } from '@/components/ui/badge'
export default function StampCard({ stampCount, stampsRequired, rewardDescription }: {
  stampCount: number; stampsRequired: number; rewardDescription: string
}) {
  return (
    <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 max-w-sm">
      <h3 className="font-semibold mb-1">Carte fidélité</h3>
      <p className="text-sm text-gray-500 mb-4">{rewardDescription}</p>
      <div className="grid grid-cols-5 gap-3">
        {Array.from({ length: stampsRequired }, (_, i) => (
          <div key={i} className={`w-10 h-10 rounded-full flex items-center justify-center text-lg
            ${i < stampCount ? 'bg-black text-white' : 'bg-gray-100 text-gray-300'}`}>✂</div>
        ))}
      </div>
      <p className="text-sm mt-4">
        {stampCount}/{stampsRequired} tampons
        {stampCount >= stampsRequired && <Badge className="ml-2">Récompense disponible !</Badge>}
      </p>
    </div>
  )
}
```

- [ ] `src/app/(client)/loyalty/page.tsx`

```typescript
import { getUser } from '@/lib/auth/session'
import { createAdminClient } from '@/lib/db/client'
import StampCard from '@/components/StampCard'

export default async function LoyaltyPage() {
  const user = await getUser()
  const admin = createAdminClient()
  const { data: salon } = await admin.from('salons').select('id').limit(1).single()
  const [{ data: card }, { data: reward }] = await Promise.all([
    admin.from('loyalty_cards').select('*').eq('client_id', user!.id).eq('salon_id', salon!.id).single(),
    admin.from('loyalty_rewards').select('*').eq('salon_id', salon!.id).eq('is_active', true).limit(1).single(),
  ])
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold mb-6">Ma fidélité</h1>
      {!card && <p className="text-gray-500">Aucune visite enregistrée pour le moment.</p>}
      {card && reward && (
        <StampCard stampCount={card.stamp_count} stampsRequired={reward.stamps_required} rewardDescription={reward.reward_description} />
      )}
    </main>
  )
}
```

- [ ] Commit

```bash
git add src/app/(client)/ src/components/StampCard.tsx
git commit -m "feat: client loyalty page — stamp card display"
```

---

## Chunk 5: Pages publiques, Tests E2E, Déploiement

### Task 16: Pages publiques

**Files:** `src/app/(public)/page.tsx`, `src/app/(public)/barbers/page.tsx`, `src/app/(public)/barbers/[id]/page.tsx`

- [ ] `src/app/(public)/page.tsx`

```typescript
import { createAdminClient } from '@/lib/db/client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default async function Home() {
  const admin = createAdminClient()
  const { data: salon } = await admin.from('salons').select('name, description, address').limit(1).single()
  return (
    <main className="min-h-screen">
      <section className="py-24 text-center px-4">
        <h1 className="text-5xl font-bold mb-4">{salon?.name ?? 'Le Salon'}</h1>
        <p className="text-xl text-gray-500 mb-2">{salon?.description}</p>
        {salon?.address && <p className="text-gray-400 mb-8">{salon.address}</p>}
        <Link href="/booking"><Button size="lg">Prendre rendez-vous</Button></Link>
      </section>
    </main>
  )
}
export const metadata = { title: 'Réserver un rendez-vous', description: 'Prenez rendez-vous en ligne.' }
```

- [ ] `src/app/(public)/barbers/page.tsx`

```typescript
import { createAdminClient } from '@/lib/db/client'
import Link from 'next/link'
import { Card } from '@/components/ui/card'

export default async function BarbersPage() {
  const admin = createAdminClient()
  const { data: barbers } = await admin.from('barbers')
    .select('id, bio, photo_url, users(full_name)').eq('is_active', true)
  return (
    <main className="max-w-4xl mx-auto py-12 px-4">
      <h1 className="text-3xl font-bold mb-8">Nos coiffeurs</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {barbers?.map(b => (
          <Link key={b.id} href={`/barbers/${b.id}`}>
            <Card className="p-6 hover:shadow-md transition-shadow cursor-pointer">
              {b.photo_url && <img src={b.photo_url} alt="" className="w-24 h-24 rounded-full object-cover mb-4" />}
              <h2 className="text-xl font-semibold">{(b.users as any)?.full_name}</h2>
              {b.bio && <p className="text-gray-500 mt-2">{b.bio}</p>}
            </Card>
          </Link>
        ))}
      </div>
    </main>
  )
}
```

- [ ] `src/app/(public)/barbers/[id]/page.tsx`

```typescript
import { createAdminClient } from '@/lib/db/client'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { notFound } from 'next/navigation'

export default async function BarberProfilePage({ params }: { params: { id: string } }) {
  const admin = createAdminClient()
  const { data: barber } = await admin.from('barbers')
    .select('id, bio, photo_url, users(full_name), barber_services(services(id, name, duration_min, price_cents))')
    .eq('id', params.id).eq('is_active', true).single()
  if (!barber) notFound()
  const name = (barber.users as any)?.full_name ?? 'Coiffeur'
  const services = (barber.barber_services as any[])?.map((bs: any) => bs.services) ?? []
  return (
    <main className="max-w-2xl mx-auto py-12 px-4">
      {barber.photo_url && <img src={barber.photo_url} alt={name} className="w-32 h-32 rounded-full object-cover mb-4" />}
      <h1 className="text-3xl font-bold mb-2">{name}</h1>
      {barber.bio && <p className="text-gray-600 mb-6">{barber.bio}</p>}
      <h2 className="text-xl font-semibold mb-3">Prestations</h2>
      <div className="space-y-2 mb-8">
        {services.map((s: any) => (
          <div key={s.id} className="flex justify-between py-2 border-b">
            <span>{s.name} — {s.duration_min} min</span>
            <span className="font-medium">{(s.price_cents / 100).toFixed(2)} €</span>
          </div>
        ))}
      </div>
      <Link href={`/booking?barberId=${barber.id}`}><Button size="lg" className="w-full">Réserver avec {name}</Button></Link>
    </main>
  )
}
```

- [ ] `src/app/api/health/route.ts`

```typescript
import { NextResponse } from 'next/server'
export async function GET() {
  return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() })
}
```

- [ ] Commit

```bash
git add src/app/(public)/ src/app/api/health/
git commit -m "feat: public pages — landing, barbers list, barber profile, health check"
```

---

### Task 17: Tests E2E

**Files:** `playwright.config.ts`, `tests/e2e/seed.ts`, `tests/e2e/booking-flow.spec.ts`, `tests/e2e/no-show.spec.ts`, `tests/e2e/loyalty.spec.ts`

- [ ] `playwright.config.ts`

```typescript
import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:3000' },
  webServer: { command: 'npm run dev', port: 3000, reuseExistingServer: !process.env.CI },
})
```

- [ ] `tests/e2e/seed.ts` — données de test

```typescript
import { createAdminClient } from '../../src/lib/db/client'

export async function seedTestData() {
  const admin = createAdminClient()
  // Salon
  const { data: salon } = await admin.from('salons').upsert({ id: 'test-salon-id', name: 'Salon Test', cancellation_window_hours: 24 }, { onConflict: 'id' }).select().single()
  // Coiffeur (user fictif pour les tests)
  await admin.from('users').upsert({ id: 'test-barber-user-id', email: 'barber@test.com', full_name: 'Jean Test', roles: ['barber'] }, { onConflict: 'id' })
  const { data: barber } = await admin.from('barbers').upsert({ id: 'test-barber-id', user_id: 'test-barber-user-id', salon_id: 'test-salon-id', is_active: true }, { onConflict: 'id' }).select().single()
  // Service
  const { data: service } = await admin.from('services').upsert({ id: 'test-service-id', salon_id: 'test-salon-id', name: 'Coupe', duration_min: 30, price_cents: 2000, is_active: true }, { onConflict: 'id' }).select().single()
  // Disponibilité lundi-vendredi 9h-18h
  for (const day of [1, 2, 3, 4, 5]) {
    await admin.from('availabilities').upsert({ barber_id: 'test-barber-id', day_of_week: day, start_time: '09:00', end_time: '18:00' }, { onConflict: 'barber_id,day_of_week' })
  }
  await admin.from('barber_services').upsert({ barber_id: 'test-barber-id', service_id: 'test-service-id' }, { onConflict: 'barber_id,service_id' })
  return { salon, barber, service }
}

export async function cleanupTestData() {
  const admin = createAdminClient()
  await admin.from('bookings').delete().eq('salon_id', 'test-salon-id')
  await admin.from('barber_services').delete().eq('barber_id', 'test-barber-id')
  await admin.from('availabilities').delete().eq('barber_id', 'test-barber-id')
  await admin.from('barbers').delete().eq('id', 'test-barber-id')
  await admin.from('services').delete().eq('salon_id', 'test-salon-id')
  await admin.from('users').delete().eq('id', 'test-barber-user-id')
  await admin.from('salons').delete().eq('id', 'test-salon-id')
}
```

- [ ] `tests/e2e/booking-flow.spec.ts`

```typescript
import { test, expect } from '@playwright/test'
import { seedTestData, cleanupTestData } from './seed'

test.beforeAll(async () => { await seedTestData() })
test.afterAll(async () => { await cleanupTestData() })

test('tunnel guest — booking visible dans les créneaux', async ({ page }) => {
  await page.goto('/booking')
  // Étape 1 : coiffeur
  await page.getByText('Jean Test').click()
  // Étape 2 : prestation
  await page.getByText('Coupe').click()
  // Étape 3 : créneau
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1)
  const dateStr = tomorrow.toISOString().slice(0, 10)
  await page.locator('input[type=date]').fill(dateStr)
  await page.waitForSelector('button:has-text(":")')
  await page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first().click()
  // Étape 4 : guest
  await page.getByPlaceholder('votre@email.fr').fill('guest@test.com')
  await page.getByRole('button', { name: 'Continuer sans compte' }).click()
  // Étape 5 : paiement (on vérifie juste que l'écran s'affiche)
  await expect(page.getByText('Sécurisation du créneau')).toBeVisible()
})

test('race condition — un seul booking pour le même créneau', async ({ browser }) => {
  await seedTestData()
  const ctx1 = await browser.newContext()
  const ctx2 = await browser.newContext()
  const [p1, p2] = await Promise.all([ctx1.newPage(), ctx2.newPage()])

  // Les deux naviguent jusqu'au choix de créneau en même temps
  await Promise.all([p1.goto('/booking'), p2.goto('/booking')])

  // Cliquer sur le même coiffeur + prestation (non testable entièrement sans SumUp sandbox)
  // Ce test vérifie que l'index unique DB rejette la deuxième insertion
  // En pratique, tester via l'API directement :
  const { createAdminClient } = await import('../../src/lib/db/client')
  const admin = createAdminClient()
  const slot = new Date(); slot.setDate(slot.getDate() + 2); slot.setHours(10, 0, 0, 0)
  const { error: e1 } = await admin.from('bookings').insert({ salon_id: 'test-salon-id', barber_id: 'test-barber-id', service_id: 'test-service-id', start_at: slot.toISOString(), end_at: new Date(slot.getTime() + 30 * 60000).toISOString(), status: 'confirmed' })
  const { error: e2 } = await admin.from('bookings').insert({ salon_id: 'test-salon-id', barber_id: 'test-barber-id', service_id: 'test-service-id', start_at: slot.toISOString(), end_at: new Date(slot.getTime() + 30 * 60000).toISOString(), status: 'confirmed' })
  expect(e1).toBeNull()
  expect(e2?.code).toBe('23505') // unique violation
  // Cleanup
  await admin.from('bookings').delete().eq('barber_id', 'test-barber-id')
  await ctx1.close(); await ctx2.close()
})
```

- [ ] `tests/e2e/no-show.spec.ts`

```typescript
import { test, expect } from '@playwright/test'
import { createAdminClient } from '../../src/lib/db/client'
import { seedTestData, cleanupTestData } from './seed'

test.beforeAll(() => seedTestData())
test.afterAll(() => cleanupTestData())

test('no-show — booking passe au statut no_show', async () => {
  const admin = createAdminClient()
  const slot = new Date(); slot.setDate(slot.getDate() + 1); slot.setHours(14, 0, 0, 0)
  const { data: booking } = await admin.from('bookings').insert({
    salon_id: 'test-salon-id', barber_id: 'test-barber-id', service_id: 'test-service-id',
    start_at: slot.toISOString(), end_at: new Date(slot.getTime() + 30 * 60000).toISOString(),
    status: 'confirmed', sumup_checkout_id: 'fake-checkout-for-test',
  }).select().single()

  // triggerNoShow appellera SumUp — en test, on s'attend à un no_show_failed (pas de sandbox)
  const { triggerNoShow } = await import('../../src/actions/booking')
  const result = await triggerNoShow(booking!.id)
  const { data: updated } = await admin.from('bookings').select('status').eq('id', booking!.id).single()
  expect(['no_show', 'no_show_failed']).toContain(updated?.status)
  // Cleanup
  await admin.from('bookings').delete().eq('id', booking!.id)
})
```

- [ ] `tests/e2e/loyalty.spec.ts`

```typescript
import { test, expect } from '@playwright/test'
import { createAdminClient } from '../../src/lib/db/client'
import { seedTestData, cleanupTestData } from './seed'
import { completeBooking } from '../../src/actions/booking'

test.beforeAll(() => seedTestData())
test.afterAll(() => cleanupTestData())

test('completeBooking — tampon attribué de façon idempotente', async () => {
  const admin = createAdminClient()
  await admin.from('users').upsert({ id: 'test-client-id', email: 'client@test.com', full_name: 'Client Test', roles: ['client'] }, { onConflict: 'id' })
  const slot = new Date(); slot.setDate(slot.getDate() + 1); slot.setHours(15, 0, 0, 0)
  const { data: booking } = await admin.from('bookings').insert({
    salon_id: 'test-salon-id', client_id: 'test-client-id', barber_id: 'test-barber-id',
    service_id: 'test-service-id', start_at: slot.toISOString(),
    end_at: new Date(slot.getTime() + 30 * 60000).toISOString(), status: 'confirmed',
  }).select().single()

  // Appeler completeBooking deux fois (test idempotence)
  await completeBooking(booking!.id)
  await completeBooking(booking!.id)

  const { data: card } = await admin.from('loyalty_cards').select('stamp_count').eq('client_id', 'test-client-id').single()
  expect(card?.stamp_count).toBe(1) // pas 2 malgré 2 appels

  // Cleanup
  await admin.from('loyalty_stamp_events').delete().eq('booking_id', booking!.id)
  await admin.from('loyalty_cards').delete().eq('client_id', 'test-client-id')
  await admin.from('bookings').delete().eq('id', booking!.id)
  await admin.from('users').delete().eq('id', 'test-client-id')
})
```

- [ ] Installer Playwright browsers

```bash
npx playwright install chromium
```

- [ ] Commit

```bash
git add playwright.config.ts tests/e2e/
git commit -m "test: e2e — booking flow, race condition, no-show, loyalty idempotence"
```

---

### Task 18: Déploiement

**Files:** `Dockerfile`, `.gitignore`

- [ ] Activer standalone dans `next.config.ts`

```typescript
import type { NextConfig } from 'next'
const config: NextConfig = { output: 'standalone' }
export default config
```

- [ ] `Dockerfile`

```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

- [ ] Mettre à jour `.gitignore`

```
.env.local
.superpowers/
.next/
node_modules/
```

- [ ] Déployer Trigger.dev jobs

```bash
npx trigger.dev@latest deploy
# Vérifier dans le dashboard trigger.dev que les 3 jobs sont actifs
```

- [ ] Appliquer les migrations Supabase en production

```bash
supabase db push --linked
# ou : appliquer les SQL manuellement depuis le dashboard Supabase > SQL Editor
```

- [ ] Configurer les variables d'env sur Railway/Render/Hetzner

```
# Copier toutes les variables de .env.local.example
# Les renseigner dans le dashboard de l'hébergeur
```

- [ ] Premier déploiement

```bash
git add Dockerfile next.config.ts .gitignore
git commit -m "feat: deployment — Dockerfile standalone, gitignore"
git push origin main
# Railway/Render : auto-deploy depuis main
```

- [ ] Smoke test post-déploiement

```bash
curl https://your-app.example.com/api/health
# Attendu : {"status":"ok","timestamp":"..."}
```

---

## Récapitulatif des vérifications finales

1. `npm test` — tous les tests unitaires passent (slots, SumUp, SMS factory)
2. `npm run test:e2e` — tunnel booking, race condition, loyalty idempotence
3. Tunnel complet en sandbox SumUp → email de confirmation reçu
4. Dashboard barber → "Terminé" → tampon ajouté sur le compte client
5. Dashboard barber → "No-show" → statut `no_show` ou `no_show_failed`
6. Cron `send-reminders` déclenché manuellement → email + SMS reçus
7. Annulation barber → email client + SumUp auth libérée
8. `curl /api/health` sur l'URL prod → `{"status":"ok"}`

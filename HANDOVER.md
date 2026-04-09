# Quincy's Barbershop — Project Handover

This document is the single source of truth for resuming development on a new device or in a fresh Claude session. Read it fully before making any changes.

---

## What this is

A custom booking platform for **Quincy's Barbershop** — a salon with multiple barbers. It replaces Planity (~800€/yr) with a self-hosted solution at ~8€/mth, integrates SumUp (already used for card payments in the salon), and includes a loyalty stamp card system.

**Business rules that matter:**
- Booking creates a SumUp card pre-authorisation (no charge at booking)
- No-show = barber triggers a charge; completed appointment = authorization released
- 1 completed visit = 1 loyalty stamp; threshold configured by the owner
- Cancellation window enforced (configurable, default 24h)
- Barbers invited via email (Supabase inviteUserByEmail); they never appear in the client list
- Guests (no account) can book but get no loyalty stamps and no SMS reminders

---

## Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 16 (App Router) | Server Actions for all mutations |
| Hosting | Railway | Dockerfile present, auto-deploy from git |
| Database | Supabase (PostgreSQL) | Free tier, EU region |
| Auth | Supabase Auth | Google OAuth + magic link |
| Payments | SumUp API | Pre-authorise at booking, capture on no-show |
| Email | Brevo | Transactional, 300/day free |
| SMS | Abstract `ISmsProvider` | Brevo impl; swap via `SMS_PROVIDER` env var |
| Calendar UI | schedule-x | `@schedule-x/*` packages |
| Drag-and-drop | dnd-kit | Used in admin planning |
| Charts | Recharts | Stats dashboard |
| UI kit | shadcn/ui + Tailwind v4 | Custom design system on top |

---

## Environment variables

### Required (production will fail without these)

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Salon
NEXT_PUBLIC_SALON_ID=          # UUID of the single salon row

# SumUp
SUMUP_API_KEY=                  # Merchant API key from SumUp dashboard

# Email (Brevo)
BREVO_API_KEY=
BREVO_EMAIL_SENDER=noreply@lesalon.fr
BREVO_EMAIL_SENDER_NAME=Le Salon

# Cron security
CRON_SECRET=                    # Random secret, used by pg_cron to authenticate /api/cron/reminders
```

### Optional

```env
# SMS (omit to disable SMS entirely)
# SMS_PROVIDER=brevo            # brevo | console (console just logs to stdout)
# BREVO_SMS_API_KEY=
# BREVO_SMS_SENDER=

# Set to "console" in dev to avoid sending real emails
# (not yet wired — Brevo client always sends; add a mock if needed)
```

### Supabase database settings (set once in SQL editor)

Required for the pg_cron reminder job to call the app:

```sql
alter database postgres set app.settings.app_url = 'https://your-app.railway.app';
alter database postgres set app.settings.cron_secret = 'same-value-as-CRON_SECRET';
```

---

## Running locally

```bash
pnpm install
cp .env.example .env.local   # then fill in the values above
pnpm dev                     # http://localhost:3000
```

Seed the database (requires `.env.local`):

```bash
pnpm seed
```

Run unit tests:

```bash
pnpm test
```

---

## Database schema

All migrations live in `supabase/migrations/`. Apply them in order via the Supabase dashboard (SQL editor) or `supabase db push`.

### Migration history

| File | What it does |
|---|---|
| `001_initial_schema.sql` | All core tables, triggers, RLS-free (admin client used server-side) |
| `002_indexes_constraints.sql` | Performance indexes, unique constraints |
| `003_service_category.sql` | `service_categories` table, `category_id` FK on services |
| `004_shop_closures.sql` | `shop_closures` table for full-salon closures |
| `005_sortable_categories.sql` | `sort_order` columns on barbers, services, categories |
| `006_pg_cron_cleanup.sql` | Cancels expired pending bookings every 5 min |
| `007_service_color.sql` | `color` column on services (hex, shown on planning calendar) |
| `008_reminders_cron.sql` | Daily 10:00 UTC cron via pg_net → `/api/cron/reminders` |

### Key tables

**`users`** — merged auth + profile. `roles: text[]` contains `client`, `barber`, `owner` (any combination). Do not expose this table via RLS; always use the admin client server-side.

**`bookings`** — central table. Statuses: `pending → confirmed → completed` or `pending/confirmed → cancelled` or `confirmed → no_show / no_show_failed`. `lock_expires_at` is set to +10min at creation; pg_cron cancels stale `pending` bookings every 5min. `sms_reminder_sent` flags whether the J-1 reminder was sent (used as general reminder guard for both email and SMS).

**`services`** — has `color text` (nullable hex/oklch), displayed as a dot on planning calendar cards.

**`barber_services`** — pivot. A service not linked to any barber shows a warning in the admin UI.

**`availabilities`** — weekly recurring schedule per barber (day_of_week 0–6, times in HH:MM).

**`availability_exceptions`** — single-day overrides. `unavailable_all_day = true` blocks the whole day.

**`shop_closures`** — date ranges when the whole salon is closed.

**`loyalty_cards`** + **`loyalty_stamp_events`** — idempotent stamp attribution. One event per booking prevents double-stamping.

**`loyalty_redemptions`** — recorded when a client redeems a reward. Currently only has the server action (`src/actions/loyalty.ts:redeemReward`); no barber-facing UI yet (see Remaining Work).

**`sms_logs`** — audit trail for every SMS sent. Phone stored as last-4-visible mask.

---

## Source tree

```
src/
├── actions/              # Server Actions (all mutations go here)
│   ├── admin.ts          # Owner/barber CRUD: barbers, services, categories, salon settings, closures
│   ├── availability.ts   # Upsert/delete availabilities and exceptions
│   ├── booking.ts        # createBooking, cancelBooking, rescheduleBooking, completeBooking,
│   │                     # triggerNoShow, confirmBookingAfterPayment, getWeekBookings, getAvailableSlots
│   ├── loyalty.ts        # getLoyaltyCard, getAvailableRewards, redeemReward
│   ├── profile.ts        # Update user profile (name, phone, sms_opt_in)
│   └── stats.ts          # KPI data for stats dashboard (owner only)
│
├── app/
│   ├── (public)/         # No auth required
│   │   ├── page.tsx      # Landing page (hero, barbers, CTA)
│   │   ├── barbers/      # Barber list + individual profile pages
│   │   └── booking/      # Booking tunnel (SelectionStep → AuthStep → PaymentStep → ConfirmationStep)
│   │
│   ├── (client)/         # Requires auth (any role)
│   │   ├── account/      # Upcoming + past bookings, reschedule, cancel
│   │   ├── history/      # Full booking history
│   │   └── loyalty/      # Loyalty card with stamp progress
│   │
│   ├── (admin)/          # Requires barber or owner role
│   │   └── admin/        # Main dashboard (planning calendar, config, stats, clients)
│   │
│   ├── api/
│   │   ├── cron/reminders/   # POST — sends J-1 email + SMS reminders
│   │   ├── webhooks/sumup/   # POST — SumUp payment webhook (confirms booking)
│   │   ├── webhooks/sms-delivery/ # POST — SMS delivery status callback
│   │   ├── slots/            # GET — public slot availability
│   │   ├── barbers/          # GET — barber list + services
│   │   └── clients/search/   # GET — client search (used in planning add-booking modal)
│   │
│   └── auth/             # Login page, OAuth callback
│
├── components/
│   ├── admin/            # All admin-only UI components
│   │   ├── AdminTabs.tsx       # Tab shell (Planning / Configuration / Stats / Clients)
│   │   ├── BarbersSection.tsx  # Barber list + invite modal + availability editor
│   │   ├── ServicesSection.tsx # Service list + category collapsing + color picker
│   │   ├── LoyaltyRewardsSection.tsx
│   │   ├── SettingsSection.tsx # Salon info, opening hours, shop closures
│   │   ├── StatsSection.tsx    # KPI charts (Recharts)
│   │   ├── ClientsSection.tsx  # Client table with loyalty + booking stats
│   │   ├── Modal.tsx           # AdminCard, Modal, DeleteIconButton, CardIconButton
│   │   └── ConfigurationSection.tsx # Orchestrates admin config sub-sections
│   │
│   ├── calendar/
│   │   ├── types.ts      # Booking type used by calendar components
│   │   ├── utils.ts      # clientName(), STATUS_LABELS
│   │   └── BookingModal.tsx # Action modal for calendar events (cancel/complete/no-show)
│   │
│   ├── PlanningSection.tsx  # schedule-x weekly calendar — the main planning view
│   ├── BookingTunnel.tsx    # Multi-step booking wizard (client-facing)
│   ├── AvailabilityCalendar.tsx # Day-picker for booking step
│   ├── BarberCalendar.tsx   # Barber's own weekly view (barber dashboard)
│   ├── AgendaWeekView.tsx   # Used in barber mobile view
│   ├── StampCard.tsx        # Loyalty card visual component
│   ├── AccountTabs.tsx      # Client account tab shell
│   ├── PublicNav.tsx        # Shared navigation (public + client layouts)
│   ├── SiteHeader.tsx       # Header wrapper
│   ├── DarkModeToggle.tsx   # Theme toggle (canonical; admin re-exports it)
│   └── ProfileMenu.tsx      # User avatar dropdown
│
└── lib/
    ├── auth/session.ts    # getUser(), requireAuth(), requireRole()
    ├── availability/slots.ts # generateSlots() — computes free slots from availabilities + bookings
    ├── db/client.ts       # createClient() (browser SSR), createAdminClient() (service role)
    ├── db/types.ts        # User, Role TypeScript types
    ├── email/
    │   ├── client.ts      # sendEmail() via Brevo REST API
    │   └── templates/     # booking-confirmation, booking-cancelled, booking-reminder
    ├── sms/
    │   ├── provider.ts    # ISmsProvider interface
    │   ├── brevo.ts       # Brevo SMS implementation
    │   └── factory.ts     # getSmsProvider() — reads SMS_PROVIDER env var
    └── sumup/client.ts    # createSumupAuthorize, captureCheckout, cancelAuthorization, getCheckout
```

---

## Features — status

### Done

| Feature | Where |
|---|---|
| Landing page (hero, barbers, CTA) | `app/(public)/page.tsx` |
| Barber profiles + service catalogue | `app/(public)/barbers/` |
| Booking tunnel (barber → service → slot → auth → payment → confirmation) | `app/(public)/booking/` |
| SumUp card pre-authorisation at booking | `actions/booking.ts:createBooking` |
| SumUp webhook confirming booking on AUTHORIZED | `api/webhooks/sumup/route.ts` |
| Client-side fallback confirm after payment | `actions/booking.ts:confirmBookingAfterPayment` |
| Cancel booking (client or staff) + email notification | `actions/booking.ts:cancelBooking` |
| Reschedule booking (cancellation window enforced) | `actions/booking.ts:rescheduleBooking` |
| No-show trigger (captures SumUp charge) | `actions/booking.ts:triggerNoShow` |
| Complete booking + auto-stamp loyalty | `actions/booking.ts:completeBooking` |
| Client account: upcoming + past bookings | `app/(client)/account/` |
| Loyalty card display | `app/(client)/loyalty/` |
| Admin planning calendar (schedule-x) | `components/PlanningSection.tsx` |
| Planning: per-barber background color | `BARBER_PALETTE` in PlanningSection |
| Planning: per-service color dot on cards | `services.color` + `TimeGridEvent` component |
| Planning: add/edit booking from calendar | `calendar/BookingModal.tsx` + client search API |
| Planning: drag-to-reschedule | `@schedule-x/drag-and-drop` |
| Admin: invite barbers | `actions/admin.ts:inviteBarber` |
| Admin: CRUD services + categories (with color picker) | `components/admin/ServicesSection.tsx` |
| Admin: barber availability editor (weekly + exceptions) | `components/admin/BarbersSection.tsx` |
| Admin: shop opening hours + closure periods | `components/admin/SettingsSection.tsx` |
| Admin: loyalty rewards config | `components/admin/LoyaltyRewardsSection.tsx` |
| Admin: client list with loyalty + booking stats | `components/admin/ClientsSection.tsx` |
| Admin: KPI dashboard (bookings, revenue, no-show rate, occupancy, retention) | `components/admin/StatsSection.tsx` |
| Google OAuth + magic link auth | Supabase Auth, `app/auth/` |
| Dark/light mode | `ThemeProvider` + `DarkModeToggle` |
| Email: booking confirmation | `templates/booking-confirmation.ts` |
| Email: booking cancellation | `templates/booking-cancelled.ts` |
| Email: J-1 reminder | `templates/booking-reminder.ts` |
| SMS: abstract connector + Brevo impl | `lib/sms/` |
| J-1 reminder cron (10:00 UTC daily) | `api/cron/reminders/route.ts` + migration 008 |
| Expired pending booking cleanup (every 5min) | migration 006 |
| Partial upsert pattern (only changed fields sent) | all actions in `actions/admin.ts` |

### Not yet built

| Feature | Notes |
|---|---|
| **Loyalty reward redemption UI** | Server action exists (`actions/loyalty.ts:redeemReward`). Needs a barber-facing button on the booking modal or a dedicated flow during checkout. The `loyalty_redemptions` table is ready. |
| **Navigation profile icon** | `notes.md` mentions this. `ProfileMenu.tsx` exists; just needs to appear in the nav. |
| **Navigation factorization (admin)** | Client layout uses `PublicNav`; admin layout still has its own nav. Low priority. |

---

## Key design decisions

**No RLS on Supabase** — all DB access goes through `createAdminClient()` (service role) in Server Actions and API routes. The app itself enforces authorization in TypeScript (`requireAuth`, `requireRole`). RLS would add complexity for minimal benefit in a single-tenant app.

**Single salon** — the app is hard-coded to one salon. `NEXT_PUBLIC_SALON_ID` identifies it. Multi-salon support would require a tenant selector and scoped queries throughout.

**Slot generation is done in TypeScript** (`lib/availability/slots.ts`), not in SQL. It merges weekly availability + exceptions + existing bookings client-side. The `Temporal` polyfill is used for timezone-correct date arithmetic (Paris time).

**SumUp `AUTHORIZE` purpose** — pre-authorisation requires explicit activation on the SumUp merchant account (contact SumUp support). In dev/sandbox, `SUMUP_API_KEY` can be omitted; the booking flow skips the payment step.

**Schedule-x calendar keys** — each booking event is keyed as `${barberId}_${status}` in `calendarsConfig`. This guarantees every event gets the right barber background color regardless of status. Do not simplify to just `${barberId}` or color assignment breaks silently.

**SMS opt-in** — only users with `sms_opt_in = true` on their profile receive SMS. The opt-in toggle is in `app/(client)/account/`. Guests never receive SMS.

---

## Deployment checklist

1. Create Railway project, link this repo, set environment variables
2. Create Supabase project (EU region), copy URL + keys
3. Apply all 8 migrations in order via Supabase SQL editor
4. Set database settings for cron:
   ```sql
   alter database postgres set app.settings.app_url = 'https://your-app.railway.app';
   alter database postgres set app.settings.cron_secret = 'your-CRON_SECRET-value';
   ```
5. Create the single salon row in Supabase and note its UUID → `NEXT_PUBLIC_SALON_ID`
6. Configure SumUp: enable AUTHORIZE payment purpose via SumUp support, add webhook URL `https://your-app.railway.app/api/webhooks/sumup`
7. Configure Brevo: create transactional sender, create SMS sender (if SMS enabled)
8. Create the first owner account via Google OAuth, then manually set `roles = '{"owner"}'` in the `users` table
9. Verify health: `GET /api/health` should return `{"ok":true}`

---

## What to work on next

In priority order:

1. **Loyalty reward redemption UI** — most visible missing feature. When a barber marks a booking as complete and the client has enough stamps, show a "Valider une récompense" button that calls `actions/loyalty.ts:redeemReward`. The modal in `calendar/BookingModal.tsx` is the natural place.

2. **End-to-end test pass** — go through the full flow with a SumUp sandbox card: book → receive confirmation email → J-1 reminder fires → barber marks complete → stamp attributed → client sees stamp on loyalty page.

3. **Deploy to Railway + Supabase** — follow the checklist above.

4. **Profile icon in nav** — `ProfileMenu.tsx` exists, just needs to be wired into `PublicNav.tsx` and `SiteHeader.tsx`.

5. **Phase 2: extended KPI** — the stats action and dashboard already exist. Possible additions: revenue breakdown by category, loyalty stamp distribution chart, client acquisition source.

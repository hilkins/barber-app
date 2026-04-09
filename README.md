# Quincy's Barbershop

Custom booking platform for Quincy's Barbershop. Replaces Planity with a self-hosted Next.js + Supabase stack at ~8€/mth.

See **[HANDOVER.md](./HANDOVER.md)** for the full project documentation: architecture, schema, feature status, deployment checklist, and what to build next.

## Quick start

```bash
pnpm install
cp .env.local.example .env.local   # fill in Supabase + SumUp + Brevo keys
pnpm dev
```

## Commands

```bash
pnpm dev          # development server (localhost:3000)
pnpm build        # production build
pnpm test         # unit tests (vitest)
pnpm test:e2e     # end-to-end tests (playwright)
pnpm seed         # seed database (requires .env.local)
```

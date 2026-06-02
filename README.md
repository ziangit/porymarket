# Porymarket

Personal, for-fun Polymarket analytics built on public on-chain data. See
[`CLAUDE.md`](./CLAUDE.md) and [`docs/PRODUCT.md`](./docs/PRODUCT.md) for the what & why,
and [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for technical detail.

**Phase 0 (current):** a daily cron pulls the top hot events from Polymarket's Gamma
API into Supabase Postgres, and a dashboard renders them **from Postgres** (cache-first).

## Setup

### 1. Install

```bash
npm install
```

### 2. Environment

Copy the example and fill in your values:

```bash
cp .env.local.example .env.local
```

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` — from Supabase **Project Settings → API**.
  The service-role key is **server-only**; never expose it to the browser.
- `CRON_SECRET` — any long random string; the cron route checks it.
- `ANTHROPIC_API_KEY` — placeholder, unused until Phase 1.

### 3. Database

Open the **Supabase SQL Editor**, paste the contents of [`schema.sql`](./schema.sql),
and run it. (Creates all tables; Phase 0 only writes `events` + `markets`.)

### 4. Run the dev server

```bash
npm run dev
```

Open http://localhost:3000 — it'll show "No events cached yet" until you run the sync.

### 5. Populate the cache (test the cron locally)

```bash
curl -H "Authorization: Bearer $CRON_SECRET" \
  http://localhost:3000/api/cron/sync-markets
```

Returns e.g. `{ "synced": { "events": 20, "markets": 137 }, "at": "..." }`. Reload the
dashboard to see the table. Without the correct bearer header the route returns `401`.

## Deploy (Vercel)

1. Push to a **personal** GitHub repo (Hobby cron can't use org-owned repos).
2. Import the repo into Vercel and add the same env vars in the project settings.
3. [`vercel.json`](./vercel.json) registers `sync-markets` as a daily cron
   (`0 8 * * *`, UTC). Vercel automatically authorizes its cron invocations.

Hobby limits to apply: once/day cron, ~hour jitter, 10s timeout, GET only — fine for
Phase 0. Phase 2's frequent polling will need Vercel Pro or an external scheduler.

## Structure

- `app/` — App Router pages + `app/api/cron/*` routes
- `lib/` — `supabase.ts` (server client), `gamma.ts` (Gamma API client + types)
- `schema.sql` — database schema (run manually in Supabase)
- `docs/` — product & architecture docs
- `session-handoff.md` — running session state

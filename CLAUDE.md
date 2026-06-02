# CLAUDE.md — Porymarket

Porymarket is a personal, for-fun analytics project built on Polymarket's public,
on-chain data. It does three things: (1) flags suspicious / "insider-looking"
trades and alerts on them, (2) lets you paper-trade markets with fake money, and
(3) runs a daily AI analysis of the top hot events. It is **not** a startup, and it
**never** trades real money.

## Session workflow (do this every session)
- **At the start of every session, read `session-handoff.md`** to catch up on what
  was done last and what the next step is. It is imported below so it loads
  automatically — but read it deliberately before starting work.
- **Before ending substantial work, update `session-handoff.md`**: what changed,
  the current state, and the next concrete step. Keep it short and current.
- Product scope and rationale live in the imported `docs/PRODUCT.md`.
- Technical detail (schema, endpoints, data flow) lives in `docs/ARCHITECTURE.md` —
  read it **on demand**; it is intentionally not auto-loaded.

@docs/PRODUCT.md
@session-handoff.md

## Stack
- Next.js (App Router) + TypeScript
- Supabase Postgres, accessed via the `supabase-js` client
- Vercel hosting + Vercel Cron (no websockets yet)
- Anthropic API for the AI analysis feature

## Conventions
- TypeScript everywhere; use App Router **server components** for data pages.
- **Cache-first:** all market data is read into Postgres first; the UI and logic read
  from Postgres, not directly from the Polymarket APIs at request time.
- Database writes are **idempotent upserts** (upsert on `id`) so scheduled jobs are
  safe to re-run.
- The Supabase `service_role` key is **server-only**. Never import it into a client
  component or expose it to the browser.
- Cron routes must verify `Authorization: Bearer ${CRON_SECRET}` before doing work,
  and handle a GET request.
- Keep functions small. Chunk long jobs across invocations (store a cursor) rather
  than one long-running call — see the cron timeout gotcha below.
- Don't gold-plate. Build only the current phase; keep each phase shippable.

## Commands
- `npm run dev` — local dev server
- `npm run build` / `npm run start` — production build
- Test a cron route locally:
  `curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/sync-markets`
- Schema changes: edit `schema.sql`, then run it manually in the Supabase SQL Editor.

## Build plan (current phase is tracked in session-handoff.md)
- **Phase 0** — walking skeleton: cron fetches top events from Gamma → upserts to
  Postgres → dashboard renders from Postgres.
- **Phase 1** — daily AI analysis of the top 5 hot events.
- **Phase 2** — suspicious-trade tracking + alerts.
- **Phase 3** — simulation / paper trading.
- **Phase 4** — integration loop: detect → analyze → simulate → backtest.

## Critical gotchas (verified — do not relearn these the hard way)
- **Gamma rate limit:** ~60 requests/min unauthenticated. Always read from the
  Postgres cache; only hit Gamma to refresh, and batch calls.
- **Vercel Hobby cron:** once-per-day maximum, and the invocation can land anywhere
  within the scheduled hour; 10s function timeout; no retries; UTC only; GET only.
  Phase 2's frequent polling (and possibly Phase 1's AI job) will need **Vercel Pro**
  (once/min cron, 300s timeout) or an external scheduler. Design jobs to fit 10s on
  Hobby, or plan the upgrade.
- **Supabase + serverless:** the `supabase-js` client handles pooling. If a direct
  Postgres connection / ORM is added later, use the **transaction-mode pooler
  (port 6543)** for runtime queries and the **direct connection (port 5432)** for
  migrations only. The free-tier DB pauses after ~1 week idle — just unpause it.
- **CLOB `/prices-history`:** params are `market` (token/asset id), `startTs`,
  `endTs`, `interval` ∈ {max, all, 1m, 1w, 1d, 6h, 1h}, `fidelity` (minutes). Known
  issue: resolved/closed markets only return 12h+ granularity regardless of the
  requested fidelity.
- **`orderbook-history` endpoint:** undocumented and unreliable since an upstream
  provider transition — do not build anything load-bearing on historical order-book
  reconstruction.

## Project structure
- `app/` — Next.js App Router (pages + `app/api/cron/*` routes)
- `lib/` — shared helpers (Supabase client, Polymarket API clients)
- `schema.sql` — database schema (run manually in the Supabase SQL Editor)
- `docs/PRODUCT.md` — what & why (imported above)
- `docs/ARCHITECTURE.md` — technical reference (read on demand)
- `session-handoff.md` — running session state (read at start, update at end)

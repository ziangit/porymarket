# Porymarket — Architecture

> **Living document.** Update this as the system is built. It is **not** auto-loaded
> into Claude Code's context (read it on demand), so it can hold full detail without
> bloating every session.

## Overview
Cron jobs pull data from Polymarket's public APIs, write it into Supabase Postgres
(the cache and system of record), and a Next.js App Router app reads from Postgres to
render dashboards. No websockets — all ingestion is scheduled.

```
Vercel Cron ──> /api/cron/* (serverless) ──> Polymarket public APIs
                      │
                      └──> Supabase Postgres (cache + store)
                                   │
                          Next.js App Router (reads cache) ──> Dashboard UI
                                   │
                          Anthropic API (Feature 3: analysis)
                                   │
                          Discord / Telegram webhook (Feature 1: alerts)
```

## Data sources — Polymarket public APIs
All read endpoints below are public (no auth). Authentication is only required to
place real trades, which this project never does.

- **Gamma API** — `https://gamma-api.polymarket.com`
  Market/event discovery & metadata. Key endpoints: `GET /events`, `GET /markets`,
  `GET /events/{id}`. Events carry volume/liquidity used for "hot" ranking.
  Rate limit ~60 req/min unauthenticated.
- **Data API** — `https://data-api.polymarket.com`
  User/wallet-level data. Key endpoints: `GET /trades` (trade history), `GET /activity`,
  `GET /positions`, plus holder data and leaderboards. Backbone of Feature 1.
- **CLOB API** — `https://clob.polymarket.com`
  Pricing & order book. `GET /prices-history` (params: `market` = asset id, `startTs`,
  `endTs`, `interval` ∈ {max, all, 1m, 1w, 1d, 6h, 1h}, `fidelity` = minutes),
  `GET /midpoint`, `GET /book`. Backbone of Feature 2 pricing.

**Known data caveats:** `prices-history` returns only 12h+ granularity for resolved
markets; the `orderbook-history` endpoint is undocumented and unreliable.

## Data flow principles
- **Cache-first:** the UI and analysis logic always read from Postgres, never directly
  from Polymarket at request time. Cron refreshes the cache. This respects the Gamma
  rate limit and keeps pages fast.
- **Idempotent ingestion:** all writes are upserts keyed on `id`, so re-running a cron
  job is safe.
- **Chunked jobs:** wallet profiling (Feature 1) makes many sequential calls — process
  N items per invocation and store a cursor rather than running one long job (Vercel
  function timeout).

## Database schema (Supabase Postgres)
Defined in `schema.sql`, applied via the Supabase SQL Editor.

| Table           | Purpose                                   | Key columns                                                                 | Phase |
| --------------- | ----------------------------------------- | --------------------------------------------------------------------------- | ----- |
| `events`        | Event metadata + "hot" ranking            | id, slug, title, volume, liquidity, active, closed, end_date, raw_json      | 0     |
| `markets`       | Per-event market options + prices         | id, event_id (fk), question, outcomes, outcome_prices, volume, liquidity    | 0     |
| `trades`        | Observed trades (Feature 1 input)         | id, wallet, market_id, event_id, side, size, price, timestamp, raw_json     | 2     |
| `wallets`       | Wallet profile cache for scoring          | address (pk), first_seen, market_count, signals (jsonb), updated_at         | 2     |
| `ai_analyses`   | Stored daily AI write-ups                 | id, event_id, analysis_text, model, created_at                              | 1     |
| `sim_positions` | Paper-trading positions                   | id, user_id, market_id, side, size, entry_price, status, pnl, created_at    | 3     |
| `alerts`        | Flagged suspicious trades + delivery      | id, trade_id, wallet, score, reason (jsonb), delivered, created_at          | 2     |

Indexes: `events.volume`, `trades.timestamp`.

## Cron jobs
- **`sync-markets`** (Phase 0) — daily. Fetch top events from Gamma, upsert
  `events` + `markets`.
- **`daily-analysis`** (Phase 1) — daily. Rank top 5 by volume, gather odds + price
  history, call the Anthropic API, store in `ai_analyses`.
- **`poll-trades`** (Phase 2) — frequent. Poll Data API `/trades` with a stored cursor,
  profile wallets, score, write `alerts`, dispatch webhook. Needs Vercel Pro
  (once/min) or an external scheduler.

## Hosting & scheduling constraints (Vercel)
- **Hobby cron:** once/day, ~hour-window jitter, 10s timeout, no retries, UTC, GET only.
  Fine for Phases 0–1.
- **Pro:** once/min cron, 300s timeout. Required for Phase 2's polling.
  **Decision point at Phase 2:** Vercel Pro vs. an external scheduler (e.g. cron-job.org
  or GitHub Actions hitting the route) vs. Supabase scheduled functions.
- Hobby **cannot** connect to org-owned Git repos — use a personal repo.

## Database connection (Supabase)
- App queries go through `supabase-js` (pooling handled automatically).
- If a direct Postgres connection / ORM is added later: transaction-mode pooler
  (port 6543) for serverless runtime, direct connection (port 5432) for migrations only.

## Phase roadmap
- **Phase 0** — walking skeleton (`sync-markets` + dashboard).
- **Phase 1** — daily AI analysis.
- **Phase 2** — suspicious trade tracking + alerts.
- **Phase 3** — simulation / paper trading.
- **Phase 4** — integration loop: detect → analyze → simulate → backtest.

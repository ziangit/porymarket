-- Porymarket schema. Run manually in the Supabase SQL Editor.
-- All tables documented in docs/ARCHITECTURE.md. Writes are idempotent upserts on id.
--
-- Phase column (from ARCHITECTURE.md) notes when each table first gets used:
--   events, markets        -> Phase 0
--   ai_analyses            -> Phase 1
--   trades, wallets, alerts-> Phase 2
--   sim_positions          -> Phase 3
-- Tables are all created now so schema.sql is the single source of truth.

-- ── Phase 0: events + markets ────────────────────────────────────────────────

create table if not exists events (
  id          text primary key,           -- Gamma event id (string)
  slug        text,
  title       text,
  volume      double precision,
  liquidity   double precision,
  active      boolean,
  closed      boolean,
  end_date    timestamptz,
  raw_json    jsonb,                       -- full Gamma event payload
  updated_at  timestamptz default now()
);

-- "Hot" ranking is by volume desc; index it.
create index if not exists events_volume_idx on events (volume desc);

create table if not exists markets (
  id              text primary key,        -- Gamma market id (string)
  event_id        text references events (id) on delete cascade,
  question        text,
  outcomes        jsonb,                   -- parsed ["Yes","No"]
  outcome_prices  jsonb,                   -- parsed ["0.16","0.84"]
  volume          double precision,
  liquidity       double precision,
  raw_json        jsonb,
  updated_at      timestamptz default now()
);

create index if not exists markets_event_id_idx on markets (event_id);

-- ── Phase 2: trades + wallets + alerts ───────────────────────────────────────

create table if not exists trades (
  id          text primary key,           -- trade/tx identifier from Data API
  wallet      text,
  market_id   text references markets (id) on delete set null,
  event_id    text references events (id) on delete set null,
  side        text,                        -- BUY / SELL
  size        double precision,
  price       double precision,
  timestamp   timestamptz,
  raw_json    jsonb
);

-- Trade polling + scoring reads by recency; index timestamp.
create index if not exists trades_timestamp_idx on trades (timestamp desc);

create table if not exists wallets (
  address       text primary key,
  first_seen    timestamptz,
  market_count  integer,
  signals       jsonb,                     -- radar sub-scores
  updated_at    timestamptz default now()
);

create table if not exists alerts (
  id          text primary key,
  trade_id    text references trades (id) on delete cascade,
  wallet      text,
  score       double precision,
  reason      jsonb,
  delivered   boolean default false,
  created_at  timestamptz default now()
);

-- ── Phase 1: ai_analyses ─────────────────────────────────────────────────────

create table if not exists ai_analyses (
  id            text primary key,
  event_id      text references events (id) on delete cascade,
  analysis_text text,
  model         text,
  created_at    timestamptz default now()
);

-- ── Phase 3: sim_positions ───────────────────────────────────────────────────

create table if not exists sim_positions (
  id           text primary key,
  user_id      text,
  market_id    text references markets (id) on delete set null,
  side         text,
  size         double precision,
  entry_price  double precision,
  status       text,                       -- open / closed / settled
  pnl          double precision,
  created_at   timestamptz default now()
);

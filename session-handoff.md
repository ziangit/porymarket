# Session handoff

## Current state — Phase 0 complete (walking skeleton built)

The walking skeleton is implemented and the production build passes
(`npm run build` ✓). End-to-end fetch + field mapping verified against the **live**
Gamma `/events` response (20 events, 862 markets, outcomes/prices parsed fine).

What exists:
- **Next.js (App Router) + TypeScript** scaffold (Next 15, React 19), merged around
  the pre-existing `CLAUDE.md` / `docs/` without overwriting them.
- **`schema.sql`** — all 7 tables (events, markets, trades, wallets, ai_analyses,
  sim_positions, alerts) with PKs, FKs, and the `events.volume` + `trades.timestamp`
  indexes. NOT yet applied — run it in the Supabase SQL Editor.
- **`lib/supabase.ts`** — server-only service-role singleton (`getSupabaseAdmin`).
- **`lib/gamma.ts`** — Gamma client + types modeled to the real response. Handles the
  gotchas: market volume/liquidity-as-strings (uses `volumeNum`/`liquidityNum`) and
  JSON-encoded `outcomes`/`outcomePrices` (parsed via `parseStringArray`).
- **`app/api/cron/sync-markets/route.ts`** — GET, 401 unless
  `Authorization: Bearer ${CRON_SECRET}`, fetches top 20 events by volume, idempotent
  upserts events + markets, returns `{ synced, at }`. `maxDuration = 10` (Hobby).
- **`app/page.tsx`** — server component, reads top 20 events **from Postgres** by
  volume, renders question / volume / liquidity / status. Empty-state instructions.
- **`vercel.json`** — daily cron `0 8 * * *`. **`.env.local.example`**, **`.gitignore`**
  (covers `.env*`), **`README.md`**.
- Git initialized; single initial commit made. No remote (user will create the repo).
- `// Phase N plugs in here` markers left in the cron route and the dashboard.

## Next concrete step

1. Create `.env.local` from `.env.local.example` and fill in real Supabase creds +
   a `CRON_SECRET`.
2. Run `schema.sql` in the Supabase SQL Editor.
3. `npm run dev`, then hit the cron locally with the curl command from the README to
   populate the cache, and confirm the dashboard table renders real events.
4. Push to a personal GitHub repo and import to Vercel (add env vars there).

Once verified end-to-end with a real DB, begin **Phase 1** (daily AI analysis of the
top ~5 events → `ai_analyses`). The cron route already has the plug-in marker.

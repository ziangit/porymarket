// Polymarket Gamma API client. Read-only, public, no auth.
// Field names below were modeled against the LIVE /events response (see README /
// session-handoff for the verified shape) — do not rename without re-checking.
//
// Gotchas baked in here:
//  - event volume/liquidity are JSON numbers, but market volume/liquidity arrive
//    as strings; markets also expose volumeNum/liquidityNum as numbers.
//  - market.outcomes / market.outcomePrices / market.clobTokenIds are
//    JSON-ENCODED strings (e.g. "[\"Yes\",\"No\"]"), not arrays — parse them.
//  - Gamma rate limit ~60 req/min; we only call it from cron, never per request.

const GAMMA_BASE = "https://gamma-api.polymarket.com";

// ── Raw shapes (subset of fields we actually use) ────────────────────────────

export interface GammaMarket {
  id: string;
  question: string;
  conditionId?: string;
  slug?: string;
  outcomes?: string; // JSON-encoded string: "[\"Yes\",\"No\"]"
  outcomePrices?: string; // JSON-encoded string: "[\"0.16\",\"0.84\"]"
  volume?: string; // string form
  liquidity?: string; // string form
  volumeNum?: number; // numeric form (preferred)
  liquidityNum?: number; // numeric form (preferred)
  active?: boolean;
  closed?: boolean;
  [key: string]: unknown;
}

export interface GammaEvent {
  id: string;
  slug?: string;
  title?: string;
  volume?: number;
  liquidity?: number;
  active?: boolean;
  closed?: boolean;
  endDate?: string; // ISO string
  markets?: GammaMarket[];
  [key: string]: unknown;
}

// ── Fetch top hot events ─────────────────────────────────────────────────────

export async function fetchTopEvents(limit = 20): Promise<GammaEvent[]> {
  const url = new URL(`${GAMMA_BASE}/events`);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("active", "true");
  url.searchParams.set("closed", "false");
  url.searchParams.set("order", "volume");
  url.searchParams.set("ascending", "false");

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    // cron does the refreshing; never serve stale-cached fetches here.
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Gamma /events failed: ${res.status} ${res.statusText}`);
  }

  return (await res.json()) as GammaEvent[];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Safely JSON.parse a Gamma JSON-encoded string field into a string array. */
export function parseStringArray(value: string | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  fetchTopEvents,
  parseStringArray,
  type GammaEvent,
  type GammaMarket,
} from "@/lib/gamma";

// Phase 0 cron: fetch top hot events from Gamma, upsert events + markets.
// Designed to fit the Vercel Hobby 10s timeout (one batched Gamma call + two
// upserts). GET only; verifies the CRON_SECRET bearer token.

export const dynamic = "force-dynamic";
export const maxDuration = 10; // Hobby cap.

const EVENT_LIMIT = 20;

function mapEventRow(e: GammaEvent) {
  return {
    id: e.id,
    slug: e.slug ?? null,
    title: e.title ?? null,
    volume: e.volume ?? null,
    liquidity: e.liquidity ?? null,
    active: e.active ?? null,
    closed: e.closed ?? null,
    end_date: e.endDate ?? null,
    raw_json: e,
    updated_at: new Date().toISOString(),
  };
}

function mapMarketRow(m: GammaMarket, eventId: string) {
  // Prefer numeric *Num fields; market volume/liquidity also come as strings.
  const volume = m.volumeNum ?? (m.volume != null ? Number(m.volume) : null);
  const liquidity =
    m.liquidityNum ?? (m.liquidity != null ? Number(m.liquidity) : null);

  return {
    id: m.id,
    event_id: eventId,
    question: m.question ?? null,
    outcomes: parseStringArray(m.outcomes),
    outcome_prices: parseStringArray(m.outcomePrices),
    volume,
    liquidity,
    raw_json: m,
    updated_at: new Date().toISOString(),
  };
}

export async function GET(request: Request) {
  // Auth: require the shared cron secret.
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const events = await fetchTopEvents(EVENT_LIMIT);

    const eventRows = events.map(mapEventRow);
    const marketRows = events.flatMap((e) =>
      (e.markets ?? []).map((m) => mapMarketRow(m, e.id)),
    );

    const supabase = getSupabaseAdmin();

    // Idempotent upserts on primary key id.
    const { error: eventErr } = await supabase
      .from("events")
      .upsert(eventRows, { onConflict: "id" });
    if (eventErr) throw eventErr;

    if (marketRows.length > 0) {
      const { error: marketErr } = await supabase
        .from("markets")
        .upsert(marketRows, { onConflict: "id" });
      if (marketErr) throw marketErr;
    }

    // Phase 1 plugs in here: kick off / queue daily AI analysis of top events.

    return NextResponse.json({
      synced: { events: eventRows.length, markets: marketRows.length },
      at: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "sync-markets failed", message },
      { status: 500 },
    );
  }
}

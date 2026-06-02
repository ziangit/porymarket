import { getSupabaseAdmin } from "@/lib/supabase";

// Dashboard. CACHE-FIRST: reads top events from Postgres (NOT from Gamma).
// The sync-markets cron refreshes the cache; this page never hits Polymarket.

export const dynamic = "force-dynamic"; // always reflect latest cache.

interface EventRow {
  id: string;
  title: string | null;
  slug: string | null;
  volume: number | null;
  liquidity: number | null;
  active: boolean | null;
  closed: boolean | null;
}

function fmtUsd(n: number | null): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function statusOf(e: EventRow): { label: string; open: boolean } {
  if (e.closed) return { label: "closed", open: false };
  if (e.active) return { label: "open", open: true };
  return { label: "inactive", open: false };
}

export default async function Home() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("events")
    .select("id, title, slug, volume, liquidity, active, closed")
    .order("volume", { ascending: false })
    .limit(20);

  const events = (data ?? []) as EventRow[];

  return (
    <main>
      <h1>Porymarket</h1>
      <p className="subtitle">Top hot events by volume — cache-first from Postgres.</p>

      {error ? (
        <div className="empty">
          Failed to read events: {error.message}
        </div>
      ) : events.length === 0 ? (
        <div className="empty">
          No events cached yet. Run the sync cron:{" "}
          <code>
            curl -H &quot;Authorization: Bearer $CRON_SECRET&quot;
            http://localhost:3000/api/cron/sync-markets
          </code>
        </div>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Question</th>
              <th className="num">Volume</th>
              <th className="num">Liquidity</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => {
              const s = statusOf(e);
              return (
                <tr key={e.id}>
                  <td>{e.title ?? e.slug ?? e.id}</td>
                  <td className="num">{fmtUsd(e.volume)}</td>
                  <td className="num">{fmtUsd(e.liquidity)}</td>
                  <td>
                    <span className={`badge${s.open ? " open" : ""}`}>
                      {s.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* Phase 1 plugs in here: link each event to its daily AI analysis. */}
      {/* Phase 2 plugs in here: suspicious-trade alerts feed / radar scores. */}
    </main>
  );
}

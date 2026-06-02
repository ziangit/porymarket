# Porymarket — Product

## What this is
A personal, for-fun project (not a startup, not VC-backed) that turns Polymarket's
fully public, on-chain data into three tools. Because Polymarket settles on Polygon,
every wallet, trade, and position is public — which makes it possible to watch
informed money, study markets, and practice trading without risking real funds.

## Who it's for
Me. Success = I learn something, it's fun to use, and it answers one honest question:
**would following "smart money" alerts actually have made money?**

## The three features

### 1. Suspicious / "insider-looking" trade tracking + alerts
Watch public trades, flag statistically suspicious ones, and alert (Discord/Telegram).

Honest framing: these are **suspicion** signals, not proof of insider knowledge, and
reacting to public on-chain trades is legal — closer to copy-trading than to
securities insider trading.

Signal heuristics (combined into a composite "radar" score):
- **Fresh wallet** (age under ~1 day) — the strongest single tell.
- **Very short time from wallet creation to first trade.**
- **Low total market count** (e.g. under ~3 markets).
- **Concentrated entries in narrow / niche markets** (e.g. specific political outcomes).
- **Large size** — included but **de-emphasized** (whales bet big routinely; size alone
  is a weak signal).

The tool only alerts — it never auto-trades. A human reviews every alert.

### 2. Simulation / paper trading
Polymarket offers no public sandbox, so we build our own paper-trading layer: read
live prices from the public CLOB endpoints, record simulated orders at the live price,
mark positions to market, and settle when the real market resolves. Start with
top-of-book fills; add slippage modeling later. No auth, no wallet, no real money.

### 3. Daily AI analysis of the top hot events
A daily job ranks the top ~5 events by volume, gathers current odds + price history
(plus optional news), and produces a written AI analysis: what's driving the price,
market-vs-news divergence, and notable positioning.

## The differentiator (why this isn't just another tracker)
Existing tools (Polysights, PolyWallet, and others) already detect suspicious wallets,
and that edge has largely compressed. Porymarket's angle is the **integration loop**
none of them close:

> detect a suspicious trade → auto-run the AI analysis on that specific market →
> optionally open a **simulated** position following the signal → then **backtest**
> whether following these alerts would actually have made money.

That backtest is the honest answer to the survivorship bias in viral
"I made $75k with an AI bot" stories.

## Non-goals (scope discipline)
- **No real-money trading.** We never call authenticated CLOB trading endpoints and
  add no wallet integration.
- **No websockets yet** — scheduled cron polling only.
- **Not racing other traders.** This isn't about beating thousands of other alert
  subscribers to a fill; it's for learning and fun.
- **Don't gold-plate.** Each phase ships before the next begins.

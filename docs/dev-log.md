# Dev Log

One entry per ticket (or whenever something goes wrong or is learned). Newest at the bottom.

---

## 2026-12-22 — TR-3: Seeded demo traders survive a refresh

**What was built:** `Trader` type, 25 seeded demo traders in `src/data/seedTraders.ts`, `traders` + `addTrader` + `selectTraderById` in the store, Zustand `persist` with `partialize` (only `traders`, `version: 1`), and the temporary `/traders` page.

**Problems found and fixed:**

1. **`selectTraderById` was typed `(id: string) => void`** while the body actually returned `get().traders[id]`. The test wouldn't compile against it — the signature lied about what callers get. Changed to `Trader | undefined`.
   *Lesson: the return type of a getter is part of its contract; write it before writing the test.*

2. **Renamed `selectTraderId` → `selectTraderById`** to match the name used in the ticket and SRS, so docs and code refer to the same thing.

3. **Missing `key` on the traders list** (`jsx-key` lint warning + React console warning). Fixed with `key={i}`.
   *Accepted compromise: the page is append-only, rows hold no state, and the whole page is deleted in TR-5, so an index key is safe here. Elsewhere use the stable id (`trader.id`) — index keys break when items are inserted or removed mid-list.*

4. **`partialize` is the only thing keeping live prices out of localStorage**, so a test now calls the real `partialize` option and asserts its output contains `traders` and nothing else. That is the mechanical version of the "Local Storage shows traders but no prices" check.

**Verified manually in the browser:** seed loads on first run only (clearing site data brings the seeds back), a test trader survives F5, and DevTools → Application shows `trading-store` with traders but no prices.

**Tests:** 9 new in `src/store/useTradingStore.test.ts` (selector by id, unknown id → `undefined`, seed shape, `addTrader`, persistence guard). 14 total, all passing.

---

## 2026-12-20 — TR-2: Live prices ticking in a ticker

**What was built:** `Symbol` type, `COINS` (8 coins), `prices` in the store (never persisted), `parseTicker`, `useBinanceWebSocket` (one combined `@miniTicker` stream for all 8 coins, closes on unmount), `PriceTicker`/`PriceTickerItem` for BTC, ETH, SOL, BNB with a "—" placeholder until the first tick, `tabular-nums`, ▲/▼ colours.

**Problems found and fixed:**

1. **Vitest was installed but not wired up** — no config, no script. Added a `test` block to `vite.config.ts` (`environment: "jsdom"`) and `test` / `test:watch` scripts to `package.json`.

2. **`parseTicker` had no test.** Added `src/utils/parseTicker.test.ts` — positive change, negative change (proves the sign reaches the ▲/▼ logic), numeric price not string, zero change.

**Known warnings left behind (carried forward):** `useBinanceWebSocket.ts:21` — `react-hooks/exhaustive-deps` wants `updatePrice` in the dependency array. The action reference is stable in Zustand, so behaviour is correct; worth cleaning up with the TR-11 rework of this hook.

**Verified manually:** prices tick on localhost, single WS socket in DevTools → Network.

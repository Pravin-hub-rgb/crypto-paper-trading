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

---

## 2026-12-22 — TR-4: Store-based login (auth store as gatekeeper)

**What was built:** `useAuthStore` with `logIn(username, password)`, `logInAsTrader(id)`, `logout`, and `activeTraderId`; the login form now asks the store to log in and reacts to the result (`{ ok: true } | { ok: false; error }`). `logInAsTrader` backs the demo buttons. `selectTraderByUsername` was fixed to trim + lowercase the input (case-insensitive login). Session persists via `persist` on `trading-dashboard-auth` → survives F5. Signup page was cleaned out of login logic (form + zod only; duplicate username/nickname check is TR-7).

**Problems found and fixed:**

1. **Missing import in `useAuthStore.ts`** — `logIn` body called `useTradingStore.getState().selectTraderByUsername`, but the store was never imported (TS2304). Added the import; one-way dependency, no cycle (trading never imports auth).
2. **Login vs logIn naming mismatch** — the `AuthState` type said `login`, the implementation said `logIn`. TS reported missing property `login`, implicit-any parameters, and unused `login` in components. Renamed the type, implementation, and all `useAuthStore((s) => s.…)` subscriptions together.
3. **Syntax error in the new `registerTrader` block** (TR-7 work): `set((state) => {...}` was closed with `},` instead of `});`. Fixed, plus `selectTraderByNickname` now compares normalized nicknames (seed nicknames like "Trader A" were never matched by a lowercased lookup).
4. **Signup.tsx** was a copy of Login: removed the store imports, demo-login section, and navigate logic; on submit it just console-logs the form data (real sign-up deed is TR-7).

**Verified manually:** log in with correct credentials → dashboard; wrong password → error message, username stays typed; refresh after login → still logged in (persisted session); demo buttons log in without a password.

**Tests:** 8 new in `src/store/useAuthStore.test.ts` (login success, wrong password, unknown username, case-insensitive lookup, `logInAsTrader`, persistence, logout) plus 5 new in `src/store/useTradingStore.test.ts` (selectTraderByNickname, registerTrader duplicate username/nickname, success). 27 total, all passing.

**Known left:** TR-7 (sign-up deed: navigate/auto-login, duplicate checks as a store action) and the TR-4 dev log entry (this entry).

---

## 2026-12-22 — TR-7: Sign-up with duplicate checks (store gatekeeper)

**What was built:** `registerTrader({ username, password, nickname })` in `useTradingStore`. It rejects an existing username (case-insensitive, via `selectTraderByUsername`) and an existing nickname (via the new `selectTraderByNickname`, compared normalized with `trim().toLowerCase()`), then creates the trader (id via `crypto.randomUUID()`, cash 10000, `isDemo: false`) and returns `{ ok: true; trader }`. Result shape: `{ ok: true; trader } | { ok: false; field: "username" | "nickname"; error }`.

**Problems found and fixed:**

1. **Syntax error in the `registerTrader` block** — `set((state) => {...}` was closed with `},` instead of `});`; the file did not parse.
2. **Nickname lookup compared raw values** — `selectTraderByNickname` lowercased the input but compared it to the stored nickname, so seeded nicknames ("Trader A") never matched. Now both sides are normalized.
3. **Signup.tsx** was a login copy: removed the store imports, demo-login section, navigate, and loginError state; on submit it calls `registerTrader(data)`, console-logs the created trader on success (deed navigation is still open), and shows the duplicate error via RHF `setError(result.field, { message: result.error })`.

**Verified manually:** sign up with username `trader_a` or nickname `Trader A` → form shows the matching error; sign up with new values → trader appears in the store (visible on the traders list once that page returns); case variants ("TRADER_A", "  trader a ") are caught as duplicates.

**Tests:** 5 new in `src/store/useTradingStore.test.ts` (duplicate username case-insensitive, duplicate nickname case-insensitive, success creates trader, no mutation on rejection, `selectTraderByNickname` normalized lookup). 27 total, all passing.

**Known left:** after a successful sign-up the form only console-logs the trader; navigate/auto-login after signup is still undecided.

---

## 2026-12-22 — TR-5: Real app shell behind a guard

**What was built:** Navbar header now shows the logged-in trader's nickname and cash; on phones (below `md`) the top nav links are hidden and a fixed bottom tab bar (same links + Logout/Login) appears; `Layout` gained a footer with the disclaimer line ("Paper trading demo — simulated data, not investment advice."); `/login` now redirects logged-in visitors to `/` via `<Navigate replace />`.

**Problems found and fixed:**

1. **Header requirement (nickname, cash, logout)** — Navbar only had logo + nav + logout. It now reads the active trader via `selectTraderById(activeTraderId)` and shows `nickname · $cash`.
2. **Bottom tab bar** — the top nav is `hidden md:flex`; a `md:hidden fixed bottom-0` nav repeats the four links (Dashboard, Portfolio, History, Settings) plus the Logout/Login action.
3. **Disclaimer text** — no spec existed in the docs; chose "Paper trading demo — simulated data, not investment advice."
4. **Logged-in users on /login** — Login now returns `<Navigate to="/" replace />` when a session exists.

**Tests:** 2 new in `src/components/ProtectedRoute.test.tsx` (logged-out redirect to /login, logged-in renders children). 29 total, all passing.

**Verified manually:** log in → layout with nickname/cash in the header, live ticker, footer, bottom tab bar at 360px; `/portfolio` while logged out → sent to /login; refresh keeps the session on every page.

---

## 2026-12-24 — TR-6: Live portfolio (PORT-1/2/3)

**What was built:** canonical money functions in `src/utils/trading.ts` (`feeFor`, `buyCost`, `sellProceeds`, `weightedAverageEntry`, `realizedPnL`, `getPositions`, `round2`, `FEE_RATE = 0.001`); `usePortfolio(activeTraderId)` hook returning cash/equity/total P&L/return/win rate/open positions/positions rows/best+worst trade; the `/portfolio` screen (summary cards, open-positions table, best/worst trade cards); `PriceChange` extracted from the ticker for reuse; seed trades now **generated** from a raw order list (`seedOrders.ts` → `buildSeedTrades` → `buildSeedCash`) instead of hand-typed; `trades` added to `partialize` (persist `version: 4` + `migrate`).

**Problems found and fixed:**

1. **Cash double-count** — the first draft did `trader.cash + buys − sells`, but `trader.cash` is already net of every trade (proven by `seedCash.test.ts`), so cash displayed as −1,625.60 instead of 4,187.20. `cash = trader.cash`, full stop; the working example from doc 02 never replays trades on top of it.
2. **Two money-maths files** — `utils/tradeCalculations.ts` duplicated `utils/trading.ts`. Deleted the duplicate (+ its test); money maths lives in exactly one place.
3. **Missing price treated as 0** — before the first Binance tick a position looked like a −100% loss. `PositionRow.currentPrice` is now `number | null`; null renders "—" and is excluded from totals.
4. **Whole-prices subscription** — `useTradingStore(s => s.prices)` re-rendered the page on *every* tick of *any* coin. Now: `heldSymbols` (memo on trades) → a `useShallow` selector that builds a slice of only those prices. Test asserts a DOGE/BTC/SOL tick = 0 re-renders, an ETH (held) tick = 1.
5. **Stale persisted seeds (found by manual check)** — after step 6 the browser still showed only Trader A's trades: localStorage already had `version: 3` with the old 3-trade list, so `migrate` never re-ran. Bumped to `version: 4` and made migrate *replace* seed trades (ids `t-1…t-N`) while keeping anything else — i.e. future real trades. *Caveat written into the code: seed data must stop changing at TR-8, or a later version bump would wipe users' portfolios.*
6. **Hand-typed seed numbers** — cash `index === 0 ? 4187.2 : 10000` could drift from the trades. Now only raw orders are written by hand; fees, realized P&L and cash are replayed through `utils/trading.ts` (`round2` added so cents stay exact — demo-1 still equals 4187.2 to the penny). 7 traders now have orders: a partial win, a full loss, a DCA, a never-sold 3-coin account (win rate "—"), a big win (best trade) and a big loss (worst trade).
7. **Duplicate `Position` interface** — existed in both `types/trading.ts` and `utils/trading.ts`; kept the types one.
8. **Lint on the render-counting test** — counting renders means mutating a box during render, which oxlint flags. Scoped `/* oxlint-disable react/immutability */` with a comment; test-only.

**Notes:** best trade = worst trade for demo-1 is *correct* (only one sell) — they separate for traders with 2+ sells. The Sell button on position rows was deliberately left out (TR-9), as was the `EmptyState` component (TR-7).

**Tests:** 16 new — `utils/trading.test.ts` (money functions incl. the worked example), `utils/seedCash.test.ts` (every trader's cash replays their trades), `hooks/usePortfolio.test.tsx` (re-render counts + equity tracking), `data/seedTrades.test.ts` (generation, no overselling, cash direction, determinism), plus persistence/migrate cases. **48 total, all passing**; build clean; lint has only the known TR-2 `useBinanceWebSocket` warning.

---

## 2026-12-24 — TR-7: Sign up and land on an empty portfolio

**What was built:** `signupSchema` (username 3–20, password 6+, nickname 3–16 letters/numbers/underscore) in its own module; automatic login after sign-up (`logInAsTrader` + navigate to `/portfolio`); `Trader.settings.welcomeDismissed` (new persisted field → **version 5** + migrate) with a `dismissWelcome` action; the reusable `EmptyState` component (EMP-1 first use); the dismissible welcome note (EMP-4); a shared `AuthTabs` "Log in / Sign up" tab row on both auth pages.

**Problems found and fixed:**

1. **Test renders stacking** — React Testing Library only auto-cleans when vitest globals are on, which this project doesn't use; the second test found two "Sign up" buttons and a stale "portfolio page". Explicit `afterEach(cleanup)` in both new test files. (Twice: I first imported `afterEach` *from* `@testing-library/react` — it lives in `vitest`.)
2. **Fast-refresh warning** — exporting `signupSchema` from the component file made oxlint complain (`only-export-components`). Moved the schema to `signupSchema.ts`, which also gives the tests a pure module to import.
3. **Migrate clobbered the dismissed flag** — the seed re-sync spread `SEED_TRADERS` over stored traders *after* reading them, so a user who had dismissed the note got it back. The migrate now snapshots dismissed ids first, then applies seeds, then fills `settings`. The naive `{ welcomeDismissed: false, ...trader.settings }` also tripped TS2783 (explicit key always overwritten) — both fixed together, with a regression test.
4. **`getByText("Open positions")` matched twice** — the summary card and the table section share the label; the test queries the section by role/accessible name instead.

**Decisions:** the spec's "sign-up tab on the login page" is implemented as a shared tab row navigating between the `/login` and `/signup` routes (same look, no form nesting); the welcome note lives on the portfolio page because the ticket's flow is "land on 'No trades yet', read the welcome note"; its Settings-reset sentence is future truth until TR-15 adds the button.

**Tests:** 16 new — `features/auth/signup.test.tsx` (5 schema rule tests + 3 screen tests: auto-login lands on the portfolio with 10,000 cash and no trades, taken username shows a message without logging in, invalid password stays put), `features/portfolio/Portfolio.test.tsx` (EMP-1 message + action, replaced once trades exist, EMP-4 dismiss → persists → stays gone after remount, dismissal is per-trader), plus `dismissWelcome` and migrate-flag cases in the store tests. **64 total, all passing**; build clean; lint has only the known TR-2 warning.

---

## 2026-12-25 — TR-8: Buy a coin and see it in your portfolio

**What was built:** the Dashboard trade panel — coin selector over `COINS`, quantity input, live price / fee (0.1%) / total / available cash, inline errors, and Confirm disabled until the price has loaded — replacing the TR-2 "Hello, nickname" + Logout placeholder. `selectedSymbol` + `setSelectedSymbol` live in `useTradingStore` (in memory only, deliberately not in `partialize`). The `buy(symbol, quantity)` store action is the gatekeeper: it reads the active trader from the auth store and the latest live price from `get().prices` *inside* the action (TRADE-9), re-validates price loaded / positive finite quantity / at most 6 decimals / order ≥ $1 / enough cash (TRADE-4), charges `buyCost` rounded to cents (fee included, TRADE-7), and appends a BUY trade with `fee`, `realizedPnL: null` and a UUID id. First reusable `Toast`: `useToastStore` (no persist middleware — never touches localStorage) + `Toast` mounted once in `Layout`; a successful buy shows "Bought 0.5 ETH @ 3,300.00" and clears the input.

**Problems found and fixed:**

1. **`selectedSymbol` was local `useState`** — reset when navigating to Portfolio and back. Moved to the trading store; because it is not in `partialize`, the persisted state still holds exactly `traders` + `trades` (and the existing test asserting that keeps passing).
2. **Form-only validation executed nothing** — `handleConfirm` validated every rule but never bought; wiring it to `buy()` means the form is only the helpful layer and the store action enforces all rules again for any direct caller (tests, future Sell side).
3. **Confirm clickable before the price loaded** — it used to show a "Price not loaded yet." error on click. Now `disabled={price === undefined}` with `disabled:opacity-60` (Done-when).
4. **Hard-coded light-only colours** — `bg-gray-100`, `text-black`, `border-gray-500`/`text-gray-600` broke dark mode; replaced with theme-safe utilities (`border-black/15 dark:border-white/15`, `bg-black/5 dark:bg-white/10`, `opacity-60`, `dark:text-red-400`).
5. **Import cycle `useTradingStore` ↔ `useAuthStore`** — both only read each other inside action bodies (as `logIn` already did), so module evaluation is safe; covered by the buy tests.
6. **Seed-trade migration vs real buys** — user buys get UUID ids and `migrate` only replaces seed ids matching `t-\d+`, so real trades survive future migrations (seed data itself must no longer change).

**Decisions:** the trade panel stays inline in `Dashboard.tsx` for now — it will be extracted when TR-9 adds the Sell side; the chart panel remains the "chart coming soon!" placeholder (not part of TR-8) and the leaderboard panel is a later ticket; the old in-page redirect in Dashboard was dropped since the route is already behind `ProtectedRoute`.

**Tests:** 10 new — 6 store tests (`buy`: logged-out and price-not-loaded guards, every rejected input leaves cash and trades untouched, fee-inclusive deduction 4,187.20 → 2,535.55 with a BUY trade at the latest price, blended average 2 ETH @3,000 + 1 @3,300 = **3,103.10** with cash 690.70, localStorage write at version 5 with no `prices`), 4 Dashboard tests (Confirm disabled until the *selected* coin's price loads, live quote rows, buy → cash + trade + cleared input + toast, inline error for a 7-decimal quantity). **74 total, all passing**; build clean; lint has only the known TR-2 `useBinanceWebSocket` warning.

---

## 2026-12-25 — TR-9: Sell part or all and see realized P&L (Showable 2 / MVP)

**What was built:** the `sell(symbol, quantity)` store gatekeeper — reads the active trader + latest live price inside the action, re-validates price loaded / positive finite quantity / at most 6 decimals / order ≥ $1 / **coin owned** / **not more than held**, computes `proceeds = value − 0.1% fee` and `realizedPnL = proceeds − quantity × avgEntry` (both rounded to cents), raises the trader's cash by proceeds and appends a `SELL` trade with a UUID id. `positionAverageEntry(trades)` in `utils/trading.ts` replays trades in order so buys fold in fee-inclusive cost, sells never change the average, and a position at zero forgets it; `usePortfolio` and `sell` share that helper. `getPositions` rounds net quantities to 6 decimals so float dust cannot leave a ghost row. `quantityError()` now holds the shared TRADE-4 quantity rules for `buy` and `sell`. The TR-8 inline panel moved out of `Dashboard.tsx` into a reusable `TradePanel.tsx` with **Buy / Sell tabs**, a Sell side showing holding available, **Max** button, fee, proceeds (`Total`), estimated realized P&L, inline errors, Confirm sell disabled until the price loads, and `tradeSide` + `setTradeSide` in `useTradingStore` (in-memory only, not persisted). Sell tab is disabled with the hint "You don't own any X yet." when the coin is not held. `Portfolio.tsx` gets an **Action** column with a **Sell** link per row that selects that coin, sets the side to SELL and navigates to `/` — it never sells directly. On success: toast "Sold 1 ETH @ 3,500.00", input clears, and a full exit returns the panel to Buy.

**Problems found and fixed:**

1. **Average entry from every BUY ever** — `weightedAverageEntry(buys)` ignored sells, so re-buying after a partial sell or a full exit would have blended the new buy with the old average instead of the remaining position. Replaced on the portfolio/sell path by `positionAverageEntry(trades)`; kept `weightedAverageEntry` only for seed generation.
2. **Float dust** — `0.1 + 0.2 − 0.3 = 5.55e-17` would have left a phantom position after "sell all". `getPositions` now rounds the net quantity to 6 decimals (`Math.round(qty * 1e6) / 1e6`) before filtering `> 0`, with a regression test.
3. **React Compiler lint warnings** — `useMemo` around the filtered trades / positions in `TradePanel` could not be preserved (2 new warnings). Removed the unnecessary memoization (lists are tiny); lint is back to only the known TR-2 warning.
4. **Duplicate quantity rules** — buy and sell would have repeated the same checks; extracted `quantityError()`.
5. **Sell state after a full exit** — `tradeSide` stays "SELL" if left alone; the panel now derives the visible side safely (`tradeSide === "SELL" && owned > 0`) and resets to "BUY" after selling everything, so a fresh coin never opens on a dead Sell tab.
6. **A test-maths slip of my own** — expected 3,553.55 for a re-buy after a partial sell; the helper correctly gave **3,403.40** because 2 ETH remained before buying 1 more (`(2 × 3,103.10 + 4,004) / 3`). Fixed the test expectation, not the helper.

**Decisions:** `tradeSide` is in-memory only and deliberately not in `partialize`, so persistence stays at `version: 5` with no migration (test asserts `tradeSide`/`selectedSymbol` never reach localStorage). The portfolio row's Sell control is a link that pre-selects coin + side, never a one-click sell. Estimated realized P&L shows only for a valid, affordable quantity with a loaded price. Chart and leaderboard placeholders untouched (TR-10 next).

**Tests:** 20 new — 8 store tests (`sell`: logged-out / price-not-loaded guards, every rejected order incl. not owned and oversell leaving cash and trades untouched, partial sell raising cash 4,187.20 → 7,683.70 with **+393.40** realized and avg entry unchanged, full sell 11,180.20 / position disappears / re-sell rejected, worked example from a fresh account, localStorage write at version 5, `tradeSide` never persisted), 4 util tests (`positionAverageEntry` worked example, re-buy after partial sell, reset after full exit, float-dust rounding), 1 `usePortfolio` end-to-end worked example (cash 4,187.20, 2 ETH @ avg 3,103.10, at 3,600 unrealized +993.80, equity 11,387.20, +13.87%, best trade +393.40, win rate 100%), 6 Dashboard tests (Sell tab disabled + hint, holding/fee/proceeds + est. P&L + Max, partial sell through the store + toast, full sell via Max → hint + back to Buy, Confirm sell disabled until price loads, oversell inline error), 1 Portfolio test (Sell link selects ETH and opens the Sell side). **94 total, all passing**; build clean; lint has only the known TR-2 warning. Manual check passed (trader_a / demo-1: partial sell, full sell, oversell rejection, cash/position/best-trade updates). Pushed to `main` for Vercel redeploy (TR-9 done-when).

---

## 2026-12-26 — TR-10: See a candlestick chart forming live

**What was built:** the `Candle` type, `services/binance.ts` (`fetchKlines` over REST + pure `mapKline` turning Binance's array into a candle with the open time in seconds), `useKlineStream` (stream name in the URL: `.../ws/<symbol>@kline_<interval>`, no SUBSCRIBE frames), and the chart screen: `ChartPanel` (symbol header, 1m/5m/15m/1h/1d timeframe buttons, 100-candle history fetch with AbortController) hosting `TradingCharts` (lightweight-charts v5). The candlestick series is created **once** and stored in a ref: history is applied with `series.setData()` only when it changes (fetch / coin / timeframe), while each live kline arrives as a `tick` prop and is applied in place with `series.update()` — the ticket's watch-out. The chart follows the store's `selectedSymbol`, so the coin you trade is the coin you chart. `ResizeObserver` keeps the chart to its container width (CHART-4), and colours come from the doc-03 §6.1 tokens: `--color-text`, `--color-border`, plus new `--color-profit`/`--color-loss` tokens in `index.css` read via `getComputedStyle` with fallbacks (up candles green, down candles red). First reusable `ErrorBoundary` built here (TR-19 wraps the whole app with it): friendly message + Retry button around the chart.

**Problems found and fixed:**

1. **Blank chart — `Dashboard` rendered `<TradingCharts />` directly**, so `ChartPanel` was never mounted: no fetch, no `klines` log, no timeframe buttons, no data prop. All the chart code was correct but unreachable; swapped it for `<ChartPanel symbol={selectedSymbol} />`.
2. **Kline socket connected to the bare host** — `useKlineStream` used `VITE_BINANCE_WS_URL` as the whole URL and sent a `SUBSCRIBE` frame to it (the env value wins over the `/ws` fallback, so the path never existed). The stream name now lives in the URL, and `onUpdate` moved into a ref so an inline callback no longer tears the socket down on every render.
3. **A new series per data change** — an early `TradingCharts` called `chart.addSeries(...)` inside the `data` effect, stacking a candlestick series on every tick. Series creation moved to the chart-creation effect.
4. **Chart stuck on BTC** — `ChartPanel` defaulted to `"BTCUSDT"` and received no symbol; the dashboard now passes the store's `selectedSymbol`.
5. **No resize** — width was set once at creation; added a `ResizeObserver` (guarded by `typeof ResizeObserver !== "undefined"` because jsdom has none, or the Dashboard tests would crash).
6. **Hard-coded chart colours** — replaced `#D9D9D9`/`rgba(42,46,57,0.5)` with token lookups; added `--color-border`, `--color-profit`, `--color-loss` to `@theme`.
7. **Lint warning I introduced** — resetting `data`/`tick` synchronously in the fetch effect tripped `react(set-state-in-effect)`. Fixed the idiomatic way: the canvas is a child component keyed by `${symbol}-${interval}`, so a coin/timeframe switch remounts it with fresh state instead of resetting inside an effect.
8. **Environment, not code** — Firefox cannot establish any `wss://data-stream.binance.vision` connection (profile/extension/DNS side; no CSP exists in the repo), while Chromium works; chart history survives because it comes over plain HTTPS. The two `WebSocket is closed before the connection is established` lines in dev are StrictMode discarding the first of two mounts — dev-only, absent in production. The temporary `console.log("klines"...)` diagnostic was removed once the real cause (item 1) was found.

**Decisions:** `data` (history) and `tick` (live) are separate props so `setData` and `update()` never mix; live bars append via `update()` and are trimmed/backfilled by TR-11's reconnect work rather than re-setting 100 bars per second. `ErrorBoundary` lives in `components/` from here on. `.env` stays on `VITE_BINANCE_WS_URL=wss://data-stream.binance.vision` (combined-stream URL keeps `/` between streams — the earlier `&` change was a misread of the docs and was reverted).

**Tests:** 6 new — 3 `services/binance.test.ts` (`mapKline`: array → Candle, ms → seconds, numbers not strings) and 3 `hooks/useKlineStream.test.tsx` with a mocked `WebSocket` (one socket open and closed on unmount, **exactly one socket open after coin and timeframe switches**, callback-only changes do not reopen the socket). **100 total, all passing**; `tsc` clean; build exits 0; lint has only the known TR-2 warning.

---

## 2026-12-26 — TR-11: Lose the connection and recover safely

**What was built:** `ConnectionStatus` (`connecting` / `live` / `reconnecting` / `offline`) and `connectionStatus` + `setConnectionStatus` in `useTradingStore` (in-memory only, deliberately outside `partialize`). `useBinanceWebSocket` now reports an *honest* status from real socket events — `connecting` while opening, `live` only from a real `onopen`, `reconnecting` on an unexpected close, `offline` when the browser reports no network — and exposes a stable `reconnect()`. Stale detection: while `live`, 10 seconds without a single message closes the socket, which flows through `onclose` into `reconnecting`. `useConnectionMonitor(reconnect)` owns the retry policy: status `reconnecting` schedules the next attempt with `min(1000·2^attempt, 30_000)` ms, the history resets to 1s the moment the feed is `live` (the no-storm watch-out), `offline` stops retries, and the browser `online` event retries immediately (leaving a healthy feed alone). `ConnectionBanner` (first use in `Layout`): `role="status"` banner with the RES-1 message "Connection lost, trying to reconnect" plus connecting/offline variants, hidden while live. RES-1 greying everywhere prices appear: ticker items (`opacity-50` + "Stale price — the feed is down" tooltip), the trade panel's price row, and the Portfolio page (Total equity / Total P&L / Return cards and the position row's current price / value / unrealized cells — Cash and other non-price numbers untouched). TRADE-8: `buy` and `sell` refuse with "The price feed is down — trading is paused until it reconnects." before touching cash or trades, and the Confirm button disables with an amber hint. The kline socket gets the same backoff reconnect but stays silent about shared status; on a re-open it fires `onReconnect`, so `ChartCanvas` re-fetches 100 candles from REST and `setData()` closes the gap (RES-3). New `usePageVisible` hook (hidden → visible transition only, callback in a ref): App uses it to check the feed (reconnect if not `live`) and show a brief `feedUpdating` "Updating…" banner for 1.5s (RES-4), and `ChartCanvas` uses it to reload recent candles when the tab returns.

**Problems found and fixed:**

1. **A monitor that faked the truth** — the first draft set `live` on a 1-second timer, never incremented its attempt, never re-opened a socket and had no stale detection; its `NodeJS.Timeout` type did not compile either. Rewritten: the socket hook owns *how* to connect and reports honest status, the monitor only decides *when* to call `reconnect`.
2. **Initial status would have lied** — starting at `live` shows healthy prices before any socket opened; the store now starts at `connecting`.
3. **`offline` from the stale watchdog would strand the app** — `offline` only ever leaves on a browser `online` event that never comes when the network is fine. The watchdog instead closes the dead socket and lets the existing `onclose → reconnecting → backoff` pipeline do the rest.
4. **A silent-but-open socket blocks recovery** — half-open sockets still report `OPEN`, so `reconnect()`'s no-double-connect guard would refuse to replace one; and the message timestamp had to be reseeded in `onopen`, or every fresh socket would be born "stale" and loop every second.
5. **Status subscription × inline `symbols` array = socket churn** — after the hook subscribed to `connectionStatus`, every transition re-rendered and re-created the socket because the effect keyed on array identity. The effect now keys on the joined stream string (tests caught this: status bounced back to `connecting` and extra sockets appeared).
6. **`Date.now()` during render** — seeding the ref with it tripped the React Compiler purity lint rule; the ref now starts at 0 and is set in `onopen` before the watchdog can ever run.
7. **TRADE-8 broke three existing suites** — `usePortfolio`, `Dashboard` and store tests that buy/sell through the store needed `connectionStatus: "live"` in their setup, exactly like a real session has once the feed connects.

**Decisions:** the status lives in `useTradingStore` so the banner, ticker, trade panel and store guards all read one source of truth; it (and `feedUpdating`) is never persisted. The ticker socket alone owns the shared status — every price on the page reads it — while the kline socket recovers quietly and only tells its caller to backfill, so a chart hiccup never locks trading. The monitor/socket-hook split mirrors how/when, both keeping their backoff policy independent. "Updating…" is a store flag consumed by the same banner rather than a second overlay. `usePageVisible` stays generic (any tab-return work) instead of hard-coding RES-4's three duties into one hook.

**Tests:** 33 new — 6 store (status transitions, `connectionStatus` and `feedUpdating` never persisted, TRADE-8 refuses buy and sell with cash/trades untouched and allows both again when live), 7 `useBinanceWebSocket` (connecting → live only from `onopen`, drop → reconnecting, `reconnect()` opens a fresh socket, no double-connect, unmount close is not a drop, 11s of silence drops the socket and allows reconnect, a message resets the watchdog), 4 `useConnectionMonitor` (retry ~1s after a drop, growing 1s → 2s delay reset by `live`, offline stops retries and `online` retries, network blip leaves a healthy feed alone), 5 banner (hidden when live, reconnecting and offline messages, polite announcement, "Updating…"), 1 Dashboard (Confirm disabled + hint while down, re-enabled when live), 3 `useKlineStream` (backoff reconnect, no reconnect after unmount, `onReconnect` only on a real re-open), 2 `ChartPanel` (backfill refetch after reconnect, reload on tab return), 3 `usePageVisible` (fires on hidden → visible, quiet while visible, latest callback without re-subscribing), 2 Portfolio (price-derived numbers grey with the stale marker while Cash stays untouched, normal again when live). **133 total, all passing**; `tsc` clean; build exits 0; lint has **0 warnings** — the long-known TR-2 `missing dependency: 'updatePrice'` warning disappeared as a side effect of the new effect dependencies.

---

## 2026-12-26 — TR-12: See your trade history with filters

**What was built:** the History page over data that already existed (no new store fields, no migration). HIST-1: the active trader's trades in a table — time, coin, side (BUY green / SELL red), price, quantity, fee, realized P&L — **newest first**, realized P&L on sells and `--` on buys, `overflow-x-auto` + `min-w-[640px]` so it scrolls on a 360px phone like the Portfolio table. EMP-2: a trader with no trades gets the reusable `EmptyState` with a "Make your first trade" action instead of an empty table. HIST-2: `filterTrades(trades, filter)` is a pure function in `utils/trading.ts` — optional `symbol`, `side`, `from`/`to` (both inclusive), `result: "profit" | "loss"`, combined with AND, always returning a new array; the screen keeps coin/side/result/date-range in local `useState`, offers **only the coins that trader actually traded** (no dead options), and falls back to `EmptyState "No trades match these filters."` while the filter controls stay visible.

**Problems found and fixed:**

1. **The first attempt returned `null` for an empty history** — `if (traderTrades.length === 0) return null` renders a blank page, which is exactly what EMP-2 forbids ("friendly message instead of an empty table"). The empty case now renders `EmptyState`, and `null` is kept only as a safety net for a logged-out frame that `ProtectedRoute` already prevents.
2. **No sort and no columns** — the draft showed `<div>{realizedPnL}</div>` per trade in store order. HIST-1 wants newest first and seven columns; the sort runs on the **filtered copy**, so the store's `trades` array is never reordered (and buys correctly show `--`, since their `realizedPnL` is `null`).
3. **Coin options came out in the wrong order — in the test, not the code** — I expected `["", ETHUSDT, BNBUSDT, DOGEUSDT]` (seed order) but the options are derived from the already newest-first list, so demo-5's came out DOGE, BNB, ETH. The assertion is now order-independent (both sides sorted); the component's behaviour was correct.
4. **Date range semantics** — comparing `Date.parse` values invites off-by-one traps (`to: "2026-12-10"` is midnight, so a noon trade on the 10th would vanish) and timezone/DST noise. Instead both ends compare as **UTC calendar days** via the ISO date prefix of the timestamp (`timestamp.slice(0, 10)`), which is lexicographically correct for ISO dates: `from` and `to` are genuinely inclusive.
5. **Profit/loss on sells only** — buys have `realizedPnL: null` and a break-even sell is exactly `0`, so the filter explicitly treats null as neither and `0` as neither (strictly `> 0` / `< 0`); both cases are tested so the rule can't drift.

**Decisions:** `filterTrades` is pure and lives with the other money/data logic in `utils/trading.ts`, while **sorting stays in the component** — order is presentation, filtering is logic, and each keeps one job. Filter state is local `useState`: it is ephemeral UI state and must never reach the persisted store (live/derived data stays out of localStorage, same rule as prices). The no-match state reuses `EmptyState` with its own copy rather than a second empty-table component. The page builds on the user's own first attempt — the `activeTraderId` filter was right and survived as-is.

**Tests:** 13 new — 4 History (newest-first order, `+393.40` on the sell vs `--` on buys, only the active trader's trades with all HIST-1 columns, EMP-2 empty state), 6 in `utils/trading.test.ts` for `filterTrades` (empty filter returns everything without touching the input, coin, side, inclusive date range both ends, profit/loss excluding buys and the break-even sell, **combined 4-criterion filter → exactly one trade plus a combination that matches nothing**), 3 filter-bar UI (side + date combined narrowing then the no-match message with controls still visible, coin options limited to traded coins then coin filtering, Result profit → 1 row / loss → no matches). **146 total, all passing**; `tsc` clean; build exits 0; lint has 0 warnings.

---

## 2026-12-26 — TR-13: Build a watchlist

**What was built:** `watchlist: Symbol[]` on `Trader` (seeds start with an empty one) with `addToWatchlist` / `removeFromWatchlist` actions in `useTradingStore` (WATCH-1: no duplicates — re-adding is a no-op, remove filters the symbol out). Persist version bumped 5 → 6 and `migratePersisted` fills `watchlist: []` for old payloads — while **preserving the user's saved lists** against the seed spread that re-applies every demo trader (the same trap `welcomeDismissed` needed in v5: `previousWatchlists` is snapshotted before the spread and re-applied after). The `Watchlist` panel sits under the Trade panel on the Dashboard (WATCH-2): a header with "+ Add" opening a menu that offers **only coins not already watched**, rows showing the live price and 24h change (greyed with the RES-1 stale marker while the feed is down), clicking a row selects that coin for the chart and trade panel, and each row carries an aria-labelled `[x]` remove button. An empty list shows "No coins watched yet — use + Add."

**Problems found and fixed:**

1. **The seed spread would clobber user lists** — `migratePersisted` re-applies `SEED_TRADERS` over the saved traders, which silently resets any watchlist the user had built (exactly the v5 `welcomeDismissed` trap). The previous watchlists are collected before the spread and re-applied after, so user lists survive every future migration; payloads older than the field itself get `[]`.

**Decisions:** the watchlist lives on the `Trader` (it is personal per account, like `settings`), not as a top-level store field; the add menu *filters out* watched coins instead of showing them disabled, so the options are always actionable; row selection goes through the existing `selectedSymbol` rather than introducing a second selection mechanism.

**Tests:** 3 new in `Dashboard.test.tsx` (friendly empty message; add via + Add → the coin vanishes from the menu → remove via `[x]` → empty message returns; clicking a row sets `selectedSymbol`), plus the existing persist/migrate assertions updated for version 6 and the `watchlist: []` fill. **149 total, all passing**; `tsc` clean; build exits 0; lint has 0 warnings.

---

## 2026-12-27 — TR-14: Switch indicators on and off

**What was built:** pure indicator math in `src/utils/indicators.ts` — `sma(closes, period)`, `rsi(closes, period)` (Wilder smoothing: seed = simple average of the first period's gains/losses, then `avg = (prev × (period−1) + new) / period`, null until the window fills), and `macd(closes)` → `{ macd, signal, histogram }` (EMA 12/26, 9-period signal line). `ChartPanel` gained three toggles — **SMA20 / RSI14 / MACD — off by default** per the ticket, `aria-pressed`, local state only (nothing persisted). The canvas accumulates the closes of *finished* candles (REST history seeds the array; a live tick appends only when its candle actually closes) and recomputes all three series on every data/tick change. SMA draws as a `LineSeries` on the main chart (`TradingCharts` creates it lazily the first time an indicator arrives and feeds only non-null points); RSI and MACD render as 200px `IndicatorPane`s below the chart, styled with the same doc-03 tokens as the chart itself.

**Problems found and fixed:**

1. **The first RSI reference was wrong** — its indexing produced NaN on the last element. Rewritten from scratch against the Wilder SMMA definition with hand-verified expected values (period-2 ramp → 66.67 / 85.71 / 54.55) *before* touching the implementation.
2. **The signal EMA could not consume the MACD line** — it is `(number | null)[]` until both EMAs fill, so the signal runs over `macdArr.map(v => v ?? 0)` (nulls still come out null). The first hand-calc was also off by one on the warm-up: 26 leading nulls, not 25 — the 26-EMA's first value lands at index 25, so the first `MacdPoint` is at 26.
3. **Duplicate times crashed the chart** (live report: `Assertion failed: data must be asc ordered by time`). Two causes: the REST seed included the *still-forming* candle — Binance's last kline is always in progress — and every kline tick appended the previous tick even when its time had not advanced (the stream sends many updates per candle). The accumulator now treats history as "all but the last = finished, last = forming" and records a candle only when its time is newer than everything already recorded (replacing the final close when an earlier tick already recorded it) — strictly ascending by construction. The regression test drives same-candle ticks, a new candle and the RSI pane, asserting every `setData` payload has unique ascending times, and was verified to **fail** against the old logic.
4. **SMA would not turn off** — the feed effect early-returned when the `indicators` prop became `undefined`, leaving the line's last data on screen; it now calls `series.setData([])` on toggle-off. RSI/MACD never had the bug because their panes unmount entirely.
5. **Harness details** — no jest-dom in this project, so the toggle test asserts `getAttribute("aria-pressed")`; the lightweight-charts mock gained `LineSeries` and now captures `setData` payloads so tests can assert what actually reaches the chart.

**Decisions:** indicator math is pure and lives in `utils/` with hand-calculated fixtures — no indicator library, no snapshot tests; toggles are local UI state because the ticket never asks for persistence, so localStorage gains nothing new; the MACD pane plots the MACD line only (signal and histogram are computed and tested but not drawn, keeping the pane a single line like RSI); jsdom mocks lightweight-charts, so the drawn line is verified in Chromium by hand while the wiring itself is covered by the capturing mock.

**Tests:** 12 new — 8 in `utils/indicators.test.ts` (SMA: period-3 ramp, period 1, window larger than the series, 30-close series; RSI: period-2 ramp and 30-close series; MACD: 30-close series with its four non-null points), 1 toggle UI (all off by default, each toggles on), 1 line-series feed (11 SMA points, first at time 19), 1 toggle-off clear (`setData([])`), 1 unique-times regression. **161 total, all passing**; `tsc` clean; build exits 0; lint has 0 warnings.

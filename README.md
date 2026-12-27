# crypto-paper-trading

A browser-only **paper trading** app: watch live Binance candles, buy and sell
on a simulated account, and see your all-time leaderboard. Everything is stored
in the browser — no account server, no real money.

**Live link:** <https://crypto-paper-trading-pravin-hub-rgb.vercel.app>
*(If your Vercel project URL differs, update it here.)*

## Demo logins

Log in as one of the seeded demo traders (password `demo123`):

| Username | Nickname |
| --- | --- |
| `trader_a` | Trader A |
| `trader_b` | Trader B |
| `trader_c` | CryptoRaj |

Or create your own account on the Sign up page.

## What it is

Built ticket by ticket (TR-1 … TR-20) from the SRS:

- **Dashboard** with candlestick chart (indicators: SMA, RSI, MACD), live
  ticker, watchlist, price alerts, and the **leaderboard** (top 10, all-time,
  ranked by return %)
- **Portfolio** (cash, equity, P&L, win rate, open positions) and **History**
- **Settings**: theme (dark/light), default coin, alert sound, nickname change
- **Account reset** and **clear all data** (both confirm first)
- Theme toggle repaints the whole app, including chart colors; the app is
  keyboard reachable, labelled, and respects reduced motion

## Stack and why

| Layer | Choice | Why |
| --- | --- | --- |
| UI | React 19 + TypeScript, Tailwind CSS v4 | Function components, type-safe store, `html.dark` class theming |
| State | **Zustand** (not Redux Toolkit) | No provider boilerplate; slices are plain functions; `persist` middleware for localStorage |
| Routing | react-router | Declarative routes; protected routes for login-required pages |
| Charts | `lightweight-charts` | Lightweight candlesticks/indicators |
| Forms | react-hook-form + zod | Schema validation at the edge and the store |
| Tests | Vitest + Testing Library, oxlint | jsdom-friendly, no jest-dom (assert with `getAttribute`) |
| Package manager | bun | Fast installs, scripts as in `package.json` |

## Running it

Requirements: [Bun](https://bun.sh) 1.1+, Node 18+ for the build tooling.

```bash
bun install
bun run dev        # local dev server
bun run build      # type-check + production build (outputs dist/)
bun run test       # all tests
bun run lint       # oxlint
bun run preview    # serve the production build
```

Optional: copy `.env.example` to `.env` to point at another Binance
endpoint (defaults to the public Binance ones).

## Project structure

```
crypto-paper-trading/
├── docs/                  # SRS and ticket list
├── src/
│   ├── assets/           # template icons (not used by the app UI)
│   ├── components/       # ChartPanel, IndicatorPane, ErrorBoundary,
│   │                     # ConfirmDialog, ConnectionBanner, Toast,
│   │                     # PriceTicker, ProtectedRoute, Navbar
│   ├── constants/        # coin list, storage keys
│   ├── data/             # seed traders, trades, orders, cash
│   ├── features/         # auth (Login/Signup), dashboard (Dashboard,
│   │                     # Leaderboard, TradePanel, Watchlist, Alerts),
│   │                     # history, portfolio, settings
│   ├── hooks/            # usePortfolio, useLeaderboard, usePriceAlerts,
│   │                     # useConnectionMonitor, useTheme,
│   │                     # useApplySettings, usePageTitle, ...
│   ├── services/         # Binance REST/WS client
│   ├── store/            # useTradingStore, useAuthStore, useToastStore
│   ├── types/            # shared TypeScript types
│   └── utils/            # money math (trading.ts), indicators,
│                          # sound, seedCash, parsing
├── package.json
├── vite.config.ts
└── README.md
```

## Known limitations (repeat of SRS section 10)

1. **Everything is stored in the browser.** Each browser has its own accounts.
   A real student on their own laptop will not appear on another person's
   screen.
2. The leaderboard shows **seeded demo traders plus accounts created in that
   browser**. The traders-joined counter includes the demo traders.
3. Authentication is **simulated**. Passwords sit in browser storage. This is
   fine for a demo and never acceptable for real money.
4. The upgrade path is a real backend (Node.js, Prisma, PostgreSQL), which
   would make accounts, trades, and the leaderboard truly shared.

## Upgrade path

Move to a real backend: Node.js, Prisma, PostgreSQL. Accounts, trades and the
leaderboard would then be truly shared between browsers.

## v2 ideas

- Admin role
- Weekly leaderboard
- Stop-loss orders

import type { Side, Symbol } from "../types/trading";

/**
 * The order history we replay to generate seed trades.
 * Only the raw orders live here — fees, P&L and cash are all derived by
 * `seedTrades.ts` through the pure money functions in `utils/trading.ts`.
 *
 * demo-1 is the worked example from document 02, section 6 and must not change.
 */
export type SeedOrder = {
  traderId: string;
  symbol: Symbol;
  side: Side;
  quantity: number;
  price: number;
  timestamp: string;
};

export const SEED_ORDERS: SeedOrder[] = [
  // demo-1 (Trader A) — the worked example: 2 ETH @3,000 + 1 @3,300, sell 1 @3,500
  { traderId: "demo-1", symbol: "ETHUSDT", side: "BUY", quantity: 2, price: 3000, timestamp: "2026-12-01T10:00:00Z" },
  { traderId: "demo-1", symbol: "ETHUSDT", side: "BUY", quantity: 1, price: 3300, timestamp: "2026-12-05T14:30:00Z" },
  { traderId: "demo-1", symbol: "ETHUSDT", side: "SELL", quantity: 1, price: 3500, timestamp: "2026-12-10T12:00:00Z" },

  // demo-2 (Trader B) — BTC swing: partial win, still holds 0.1 BTC
  { traderId: "demo-2", symbol: "BTCUSDT", side: "BUY", quantity: 0.1, price: 60000, timestamp: "2026-12-02T09:00:00Z" },
  { traderId: "demo-2", symbol: "BTCUSDT", side: "SELL", quantity: 0.05, price: 64000, timestamp: "2026-12-08T11:00:00Z" },
  { traderId: "demo-2", symbol: "BTCUSDT", side: "BUY", quantity: 0.05, price: 62000, timestamp: "2026-12-14T16:00:00Z" },

  // demo-3 (Trader C) — full round trip at a loss, no open position left
  { traderId: "demo-3", symbol: "SOLUSDT", side: "BUY", quantity: 10, price: 200, timestamp: "2026-12-03T10:00:00Z" },
  { traderId: "demo-3", symbol: "SOLUSDT", side: "SELL", quantity: 10, price: 170, timestamp: "2026-12-09T10:00:00Z" },

  // demo-4 (CryptoRaj) — DCA in two lots, sells half, keeps 2 SOL open
  { traderId: "demo-4", symbol: "SOLUSDT", side: "BUY", quantity: 2, price: 150, timestamp: "2026-12-04T08:00:00Z" },
  { traderId: "demo-4", symbol: "SOLUSDT", side: "BUY", quantity: 2, price: 140, timestamp: "2026-12-07T08:00:00Z" },
  { traderId: "demo-4", symbol: "SOLUSDT", side: "SELL", quantity: 2, price: 170, timestamp: "2026-12-16T08:00:00Z" },

  // demo-5 (MoonMia) — three coins, never sold: win rate shows "—"
  { traderId: "demo-5", symbol: "ETHUSDT", side: "BUY", quantity: 0.5, price: 3200, timestamp: "2026-12-05T12:00:00Z" },
  { traderId: "demo-5", symbol: "BNBUSDT", side: "BUY", quantity: 5, price: 600, timestamp: "2026-12-06T12:00:00Z" },
  { traderId: "demo-5", symbol: "DOGEUSDT", side: "BUY", quantity: 1000, price: 0.2, timestamp: "2026-12-11T12:00:00Z" },

  // demo-8 (BlockBella) — the big win, fills the "best trade" card
  { traderId: "demo-8", symbol: "BTCUSDT", side: "BUY", quantity: 0.15, price: 55000, timestamp: "2026-12-06T10:00:00Z" },
  { traderId: "demo-8", symbol: "BTCUSDT", side: "SELL", quantity: 0.15, price: 70000, timestamp: "2026-12-17T10:00:00Z" },

  // demo-12 (WhaleWendy) — the big loss, fills the "worst trade" card
  { traderId: "demo-12", symbol: "ETHUSDT", side: "BUY", quantity: 2.5, price: 3400, timestamp: "2026-12-07T09:00:00Z" },
  { traderId: "demo-12", symbol: "ETHUSDT", side: "SELL", quantity: 2.5, price: 3100, timestamp: "2026-12-18T09:00:00Z" },
];

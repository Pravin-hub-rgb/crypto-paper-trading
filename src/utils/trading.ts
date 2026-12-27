import type { Position, Side, Symbol, Trade, Trader } from "../types/trading";

const isBuy = (side: Side): boolean => side === "BUY";

/** TR-12 (HIST-2): every field is optional; fields combine with AND. */
export type TradeFilter = {
  /** exact coin, e.g. "ETHUSDT" */
  symbol?: Symbol;
  /** exact side */
  side?: Side;
  /** inclusive first day, "YYYY-MM-DD" */
  from?: string;
  /** inclusive last day, "YYYY-MM-DD" */
  to?: string;
  /** realized result — sells only (buys have no realized P&L) */
  result?: "profit" | "loss";
};

/**
 * Pure filtering of a trader's trades (HIST-2): coin, side, date range and
 * profit/loss, combined. An empty filter returns every trade (a new array —
 * the input is never reordered or mutated).
 *
 * Dates compare as UTC calendar days (the ISO date prefix of the timestamp),
 * so `from` and `to` are both inclusive. `result` applies to sells only: a
 * buy has `realizedPnL: null`, and a break-even sell (exactly 0) counts as
 * neither profit nor loss.
 */
export function filterTrades(trades: Trade[], filter: TradeFilter): Trade[] {
  return trades.filter((trade) => {
    if (filter.symbol !== undefined && trade.symbol !== filter.symbol) return false;
    if (filter.side !== undefined && trade.side !== filter.side) return false;

    const day = trade.timestamp.slice(0, 10);
    if (filter.from && day < filter.from) return false;
    if (filter.to && day > filter.to) return false;

    if (filter.result !== undefined) {
      const pnl = trade.realizedPnL;
      if (pnl === null) return false;
      if (filter.result === "profit" && pnl <= 0) return false;
      if (filter.result === "loss" && pnl >= 0) return false;
    }

    return true;
  });
}

export function getPositions(trades: Trade[]): Position[] {
  const netBySymbol = new Map<Symbol, number>();

  for (const trade of trades) {
    const current = netBySymbol.get(trade.symbol) ?? 0;
    netBySymbol.set(
      trade.symbol,
      isBuy(trade.side) ? current + trade.quantity : current - trade.quantity,
    );
  }

  return [...netBySymbol.entries()]
    .map(([symbol, quantity]) => ({
      symbol,
      // quantities have at most 6 decimals — rounding off float dust makes a
      // fully sold position reach exactly zero and disappear
      quantity: Math.round(quantity * 1e6) / 1e6,
    }))
    .filter(({ quantity }) => quantity > 0);
}

export const FEE_RATE = 0.001;

export function feeFor(orderValue: number): number {
  return orderValue * FEE_RATE;
}

export function buyCost(quantity: number, price: number): number {
  const orderValue = quantity * price;
  return orderValue + feeFor(orderValue);
}

export function sellProceeds(quantity: number, price: number): number {
  const orderValue = quantity * price;
  return orderValue - feeFor(orderValue);
}

export function weightedAverageEntry(
  buys: { quantity: number; price: number }[],
): number {
  const totalQty = buys.reduce((sum, buy) => sum + buy.quantity, 0);
  const totalCost = buys.reduce(
    (sum, buy) => sum + buyCost(buy.quantity, buy.price),
    0,
  );
  return totalCost / totalQty;
}

/**
 * Average entry of the currently open position, replaying trades in order
 * (TRADE-2/5): buys fold in their fee-inclusive cost, sells leave the average
 * unchanged, and a position that reaches zero forgets its average.
 */
export function positionAverageEntry(trades: Trade[]): number {
  let quantity = 0;
  let avgEntry = 0;

  for (const trade of trades) {
    if (isBuy(trade.side)) {
      const cost = quantity * avgEntry + buyCost(trade.quantity, trade.price);
      quantity += trade.quantity;
      avgEntry = cost / quantity;
    } else {
      quantity -= trade.quantity;
      if (quantity <= 1e-9) {
        quantity = 0;
        avgEntry = 0;
      }
    }
  }

  return quantity > 0 ? avgEntry : 0;
}

export function realizedPnL(
  quantity: number,
  price: number,
  avgEntry: number,
): number {
  return sellProceeds(quantity, price) - quantity * avgEntry;
}

/** Money is rounded to whole cents wherever it is stored or shown. */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Every account starts here — signup (TR-6) and reset (TR-18) both use it. */
const STARTING_CAPITAL = 10000;

/**
 * TR-6 equity, extracted in TR-16 so the portfolio page and the leaderboard
 * compute it from the very same numbers: cash plus open positions valued at
 * live prices. A position whose price has not loaded counts as 0 — the same
 * choice the portfolio has always made while the feed is catching up.
 */
export function holdingsValueFor(
  traderTrades: Trade[],
  prices: Partial<Record<Symbol, number | null>>,
): number {
  let value = 0;
  for (const position of getPositions(traderTrades)) {
    const price = prices[position.symbol];
    if (price !== undefined && price !== null) {
      value += price * position.quantity;
    }
  }
  return value;
}

/** Return % against the $10,000 every account starts with (TR-6). */
export function returnPctFor(equity: number): number {
  return ((equity - STARTING_CAPITAL) / STARTING_CAPITAL) * 100;
}

/** Win rate over sells only; null when nothing has been sold → shown as "—". */
export function winRateFor(traderTrades: Trade[]): number | null {
  const sells = traderTrades.filter((trade) => trade.realizedPnL !== null);
  if (sells.length === 0) return null;
  const wins = sells.filter((trade) => (trade.realizedPnL ?? 0) > 0).length;
  return (wins / sells.length) * 100;
}

/** One line of the leaderboard (LB-1). Nicknames only, never usernames (LB-5). */
export type LeaderboardRow = {
  rank: number;
  traderId: string;
  nickname: string;
  equity: number;
  returnPct: number;
  winRate: number | null;
  resetCount: number;
};

export type Leaderboard = {
  /** ranked rows, best first — the view slices off the top 10 (LB-1) */
  rows: LeaderboardRow[];
  /** everyone who joined, ranked or not (LB-2) */
  total: number;
};

/**
 * TR-16 (LB-1): pure all-time ranking by return %, ties broken by higher
 * equity then earlier join date. Traders with no trades are left unranked —
 * they appear only in `total`. `cash` is already net of every trade, so this
 * never replays history on top of it.
 */
export function buildLeaderboard(
  traders: Record<string, Trader>,
  trades: Trade[],
  prices: Partial<Record<Symbol, { price: number }>>,
): Leaderboard {
  // store prices (Price objects) → plain coin → price for the shared helper
  const priceMap: Partial<Record<Symbol, number | null>> = {};
  for (const [symbol, entry] of Object.entries(prices)) {
    priceMap[symbol as Symbol] = entry.price;
  }

  const rows = Object.values(traders)
    .filter((trader) => trades.some((trade) => trade.traderId === trader.id))
    .map((trader) => {
      const mine = trades.filter((trade) => trade.traderId === trader.id);
      const equity = trader.cash + holdingsValueFor(mine, priceMap);
      return {
        traderId: trader.id,
        nickname: trader.nickname,
        equity,
        returnPct: returnPctFor(equity),
        winRate: winRateFor(mine),
        resetCount: trader.resetCount,
      };
    })
    .sort(
      (a, b) =>
        b.returnPct - a.returnPct ||
        b.equity - a.equity ||
        traders[a.traderId].joinedAt - traders[b.traderId].joinedAt,
    )
    .map((row, index) => ({ ...row, rank: index + 1 }));

  return { rows, total: Object.keys(traders).length };
}

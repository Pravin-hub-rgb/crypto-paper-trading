import type { Position, Side, Symbol, Trade } from "../types/trading";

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

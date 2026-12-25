import type { Position, Side, Symbol, Trade } from "../types/trading";

const isBuy = (side: Side): boolean => side === "BUY";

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

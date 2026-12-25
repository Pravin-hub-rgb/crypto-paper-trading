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
    .filter(([, quantity]) => quantity > 0)
    .map(([symbol, quantity]) => ({ symbol, quantity }));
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

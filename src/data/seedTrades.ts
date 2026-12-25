import type { Trade } from "../types/trading";
import {
  feeFor,
  realizedPnL,
  round2,
  weightedAverageEntry,
} from "../utils/trading";
import { SEED_ORDERS, type SeedOrder } from "./seedOrders";

const STARTING_CASH = 10000;

/**
 * Replays the raw order list through the pure money functions:
 * fee = 0.1% of the order value, realized P&L on a sell = proceeds − average entry.
 * Nothing here is hand-typed, so the numbers can never drift from `utils/trading.ts`.
 */
export function buildSeedTrades(orders: SeedOrder[]): Trade[] {
  const buysByPosition = new Map<string, { quantity: number; price: number }[]>();

  return orders.map((order, index) => {
    const key = `${order.traderId}:${order.symbol}`;
    const buys = buysByPosition.get(key) ?? [];
    const orderValue = order.quantity * order.price;

    let realized: number | null = null;
    if (order.side === "BUY") {
      buys.push({ quantity: order.quantity, price: order.price });
      buysByPosition.set(key, buys);
    } else {
      realized = round2(
        realizedPnL(order.quantity, order.price, weightedAverageEntry(buys)),
      );
    }

    return {
      id: `t-${index + 1}`,
      traderId: order.traderId,
      symbol: order.symbol,
      side: order.side,
      quantity: order.quantity,
      price: order.price,
      fee: round2(feeFor(orderValue)),
      timestamp: order.timestamp,
      realizedPnL: realized,
    };
  });
}

/** Ending cash per trader, replayed from the starting balance through the same functions. */
export function buildSeedCash(trades: Trade[]): Record<string, number> {
  const cash: Record<string, number> = {};

  for (const trade of trades) {
    const balance = cash[trade.traderId] ?? STARTING_CASH;
    const value = trade.quantity * trade.price;
    cash[trade.traderId] = round2(
      trade.side === "BUY" ? balance - (value + trade.fee) : balance + (value - trade.fee),
    );
  }

  return cash;
}

export const SEED_TRADES: Trade[] = buildSeedTrades(SEED_ORDERS);
export const SEED_CASH: Record<string, number> = buildSeedCash(SEED_TRADES);

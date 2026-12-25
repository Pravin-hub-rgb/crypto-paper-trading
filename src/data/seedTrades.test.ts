import { describe, expect, it } from "vitest";
import { SEED_TRADES, buildSeedCash, buildSeedTrades } from "./seedTrades";
import { SEED_ORDERS } from "./seedOrders";

describe("seed trades (generated from seedOrders)", () => {
  it("creates one trade per order", () => {
    expect(SEED_TRADES).toHaveLength(SEED_ORDERS.length);
    expect(SEED_TRADES.map((t) => t.id)).toEqual(
      SEED_ORDERS.map((_, i) => `t-${i + 1}`),
    );
  });

  it("marks every sell with realized P&L and every buy without", () => {
    for (const trade of SEED_TRADES) {
      if (trade.side === "SELL") {
        expect(trade.realizedPnL).not.toBeNull();
      } else {
        expect(trade.realizedPnL).toBeNull();
      }
      expect(trade.fee).toBeGreaterThan(0);
    }
  });

  it("never oversells: no trader's net position goes below zero", () => {
    const traderIds = new Set(SEED_TRADES.map((t) => t.traderId));

    for (const traderId of traderIds) {
      const net = new Map<string, number>();
      for (const trade of SEED_TRADES.filter((t) => t.traderId === traderId)) {
        const current = net.get(trade.symbol) ?? 0;
        const next =
          trade.side === "BUY" ? current + trade.quantity : current - trade.quantity;
        expect(next).toBeGreaterThanOrEqual(0);
        net.set(trade.symbol, next);
      }
    }
  });

  it("builds cash from a starting balance of 10,000", () => {
    const cash = buildSeedCash(SEED_TRADES);

    // demo-8 sold at a profit → ends above the starting balance
    expect(cash["demo-8"]).toBeGreaterThan(10000);
    // demo-3 lost money → ends below it
    expect(cash["demo-3"]).toBeLessThan(10000);
    // traders with no orders get no entry (they keep the default 10,000)
    expect(cash["demo-6"]).toBeUndefined();
  });

  it("is deterministic: the same orders produce the same trades", () => {
    expect(buildSeedTrades(SEED_ORDERS)).toEqual(SEED_TRADES);
  });
});

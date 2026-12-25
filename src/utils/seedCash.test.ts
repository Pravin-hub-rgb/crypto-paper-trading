import { describe, expect, it } from "vitest";
import { SEED_TRADERS } from "../data/seedTraders";
import { SEED_TRADES } from "../data/seedTrades";
import { buyCost, sellProceeds } from "./trading";

describe("seed cash equals recomputed from trades", () => {
  it("replays each demo trader's trades through the money functions", () => {
    const tradesByTrader = new Map<string, typeof SEED_TRADES>();
    for (const trade of SEED_TRADES) {
      const list = tradesByTrader.get(trade.traderId) ?? [];
      list.push(trade);
      tradesByTrader.set(trade.traderId, list);
    }

    for (const [id, trader] of Object.entries(SEED_TRADERS)) {
      let cash = 10000;
      for (const trade of tradesByTrader.get(id) ?? []) {
        if (trade.side === "BUY") {
          cash -= buyCost(trade.quantity, trade.price);
        } else {
          cash += sellProceeds(trade.quantity, trade.price);
        }
      }
      expect(cash).toBeCloseTo(trader.cash, 1);
    }
  });
});

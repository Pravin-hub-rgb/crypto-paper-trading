import { describe, expect, it } from "vitest";
import {
  buyCost,
  feeFor,
  realizedPnL,
  sellProceeds,
  weightedAverageEntry,
} from "./trading";

describe("money functions (doc 02 section 5/6 worked example)", () => {
  it("matches the worked example: buy 2 ETH @ 3000, buy 1 ETH @ 3300, sell 1 ETH @ 3500", () => {
    const buy1 = { quantity: 2, price: 3000 };
    const buy2 = { quantity: 1, price: 3300 };
    const avgEntry = weightedAverageEntry([buy1, buy2]);
    expect(avgEntry).toBeCloseTo(3103.1, 1);

    const proceeds = sellProceeds(1, 3500);
    expect(proceeds).toBeCloseTo(3496.5, 1);

    const pnl = realizedPnL(1, 3500, avgEntry);
    expect(pnl).toBeCloseTo(393.4, 1);

    // cash after the three orders: 10000 - buy1 - buy2 + proceeds
    const cash = 10000 - buyCost(2, 3000) - buyCost(1, 3300) + proceeds;
    expect(cash).toBeCloseTo(4187.2, 1);

    // equity at ETH 3,600 with 2 open ETH
    const equity = cash + 2 * 3600;
    expect(equity).toBeCloseTo(11387.2, 1);
    expect((equity - 10000) / 10000).toBeCloseTo(0.1387, 4);
  });

  it("computes fees at 0.1%", () => {
    expect(feeFor(6000)).toBe(6);
    expect(feeFor(3300)).toBeCloseTo(3.3, 10);
    expect(feeFor(3500)).toBeCloseTo(3.5, 10);
    expect(buyCost(2, 3000)).toBe(6006);
    expect(sellProceeds(1, 3500)).toBeCloseTo(3496.5, 1);
  });
});

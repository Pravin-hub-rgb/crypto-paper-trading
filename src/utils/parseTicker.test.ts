import { describe, expect, it } from "vitest";
import { parseTicker } from "./parseTicker";

describe("parseTicker", () => {
  it("returns the symbol, price and 24h change from a miniTicker payload", () => {
    const result = parseTicker({ s: "BTCUSDT", c: "67234.51000000", o: "66000.00000000" });

    expect(result.symbol).toBe("BTCUSDT");
    expect(result.price).toBe(67234.51);
    expect(result.changePct24h).toBeCloseTo(1.87, 2);
  });

  it("returns a positive change when the price is above the open", () => {
    const { changePct24h } = parseTicker({ s: "ETHUSDT", c: "3300", o: "3000" });

    expect(changePct24h).toBe(10);
  });

  it("returns a negative change when the price is below the open", () => {
    const { changePct24h } = parseTicker({ s: "SOLUSDT", c: "99", o: "100" });

    expect(changePct24h).toBe(-1);
  });

  it("returns a numeric price, not a string", () => {
    const { price } = parseTicker({ s: "BNBUSDT", c: "580.25", o: "575.00" });

    expect(typeof price).toBe("number");
    expect(price).toBe(580.25);
  });

  it("returns 0 change when the price equals the open", () => {
    const { changePct24h } = parseTicker({ s: "XRPUSDT", c: "0.5", o: "0.5" });

    expect(changePct24h).toBe(0);
  });
});

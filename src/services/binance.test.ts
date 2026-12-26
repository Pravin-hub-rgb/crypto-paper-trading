import { describe, expect, it } from "vitest";
import { mapKline, type BinanceKline } from "./binance";

describe("mapKline", () => {
  it("turns a Binance kline array into a Candle", () => {
    const raw: BinanceKline = [
      1798266540000, "48966.57", "48980.50", "48950.10", "48961.69", "12.34", 1798266599999,
    ];

    expect(mapKline(raw)).toEqual({
      time: 1798266540,
      open: 48966.57,
      high: 48980.5,
      low: 48950.1,
      close: 48961.69,
    });
  });

  it("converts the open time from milliseconds to seconds (the chart wants seconds)", () => {
    const raw: BinanceKline = [1700000000000, "1", "1", "1", "1", "0", 1700000059999];

    expect(mapKline(raw).time).toBe(1700000000);
  });

  it("returns numbers, not the original strings", () => {
    const raw: BinanceKline = [1700000000000, "0.5", "0.6", "0.4", "0.55", "0", 1700000059999];
    const candle = mapKline(raw);

    expect(typeof candle.open).toBe("number");
    expect(typeof candle.high).toBe("number");
    expect(typeof candle.low).toBe("number");
    expect(candle.close).toBe(0.55);
  });
});

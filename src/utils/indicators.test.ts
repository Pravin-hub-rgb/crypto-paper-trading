import { describe, expect, it } from "vitest";
import { macd, rsi, sma } from "./indicators";

// a 30-close series (a smooth trend) used for the hand-calculated checks
const sampleCloses = [
  44, 57.02, 58.06, 57.02, 56.02, 55.02, 54.02, 53.02, 52.02, 51.02, 50.02,
  49.02, 48.02, 47.02, 46.02, 45.02, 44.02, 43.02, 42.02, 41.02, 40.02,
  39.02, 38.02, 37.02, 36.02, 35.02, 34.02, 33.02, 32.02, 31.02,
];

describe("sma (TR-14)", () => {
  it("is null until the window is full, then the trailing mean", () => {
    const closes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(sma(closes, 3)).toEqual([null, null, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("with period 1 it is just each close", () => {
    expect(sma([5, 6, 7], 1)).toEqual([5, 6, 7]);
  });

  it("with period larger than the array returns all null", () => {
    expect(sma([1, 2, 3], 5)).toEqual([null, null, null]);
  });

  it("matches the hand-calculated values on a 30-close series (period 20)", () => {
    expect(
      sma(sampleCloses, 20).map((v) => (v === null ? null : +v.toFixed(4))),
    ).toEqual([
      null, null, null, null, null, null, null, null, null, null, null, null,
      null, null, null, null, null, null, null,
      49.621, 49.422, 48.522, 47.52, 46.52, 45.52, 44.52, 43.52, 42.52,
      41.52, 40.52,
    ]);
  });
});

describe("rsi (TR-14)", () => {
  it("matches the hand-calculated values on a tiny series (period 2)", () => {
    // closes: 10, 12, 11, 13, 12
    // period 2: seed avgUp=1, avgDown=0.5 -> 66.67; then SMMA updates -> 85.71, 54.55
    expect(rsi([10, 12, 11, 13, 12], 2).map((v) => (v === null ? null : +v.toFixed(4)))).toEqual([
      null,
      null,
      66.6667,
      85.7143,
      54.5455,
    ]);
  });

  it("matches the hand-calculated values on a 30-close series (period 14)", () => {
    expect(
      rsi(sampleCloses, 14).map((v) => (v === null ? null : +v.toFixed(4))),
    ).toEqual([
      null, null, null, null, null, null, null, null, null, null, null, null,
      null, null,
      53.8697, 51.7351, 49.6177, 47.523, 45.4564, 43.4229, 41.4271, 39.4732,
      37.5652, 35.7065, 33.9001, 32.1486, 30.4541, 28.8183, 27.2425, 25.7274,
    ]);
  });

  it("returns all null when the array is not longer than the period", () => {
    expect(rsi([1, 2, 3], 5)).toEqual([null, null, null]);
  });
});

describe("macd (TR-14)", () => {
  it("matches the hand-calculated values on a 30-close series", () => {
    expect(
      macd(sampleCloses).map((v) =>
        v === null ? null : { macd: +v.macd.toFixed(4), signal: +v.signal.toFixed(4), histogram: +v.histogram.toFixed(4) },
      ),
    ).toEqual([
      ...Array(26).fill(null),
      { macd: 0.1077, signal: 0.0862, histogram: 0.0215 },
      { macd: 0.1023, signal: 0.099, histogram: 0.0032 },
      { macd: 0.1019, signal: 0.1013, histogram: 0.0006 },
      { macd: 0.1018, signal: 0.1017, histogram: 0.0001 },
    ]);
  });
});

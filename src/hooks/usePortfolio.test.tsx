// This file intentionally mutates a box from inside render: counting renders is
// the whole point of the test. Scoped lint opt-out, test-only.
/* oxlint-disable react/immutability */

import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { usePortfolio } from "./usePortfolio";
import { useTradingStore } from "../store/useTradingStore";
import { SEED_TRADES } from "../data/seedTrades";
import type { Symbol } from "../types/trading";

// mutable box instead of a bare outer variable: the render-counting pattern is
// intentional in a test, but the linter (rightly) dislikes `renders++` in render
const counter = { renders: 0 };

function Probe() {
  usePortfolio("demo-1"); // demo-1 holds 2 ETH from SEED_TRADES
  counter.renders += 1;
  return null;
}

function tick(symbol: Symbol, price: number) {
  act(() => {
    useTradingStore.setState((state) => ({
      prices: { ...state.prices, [symbol]: { price, changePct24h: 0 } },
    }));
  });
}

afterEach(() => {
  cleanup();
  useTradingStore.setState({ prices: {}, trades: SEED_TRADES });
  counter.renders = 0;
});

describe("usePortfolio re-renders (ticket: a tick does not re-render the whole page)", () => {
  it("renders once with no prices yet", () => {
    render(<Probe />);

    expect(counter.renders).toBe(1);
  });

  it("does NOT re-render when a coin the trader does not hold ticks", () => {
    render(<Probe />);
    counter.renders = 0;

    tick("DOGEUSDT", 0.25);
    tick("BTCUSDT", 67000);
    tick("SOLUSDT", 180);

    expect(counter.renders).toBe(0);
  });

  it("DOES re-render when a held coin ticks, so the numbers update", () => {
    render(<Probe />);
    counter.renders = 0;

    tick("ETHUSDT", 3600);

    expect(counter.renders).toBe(1);
  });

  it("keeps equity in step with the held price", () => {
    const box: { equity: number | null } = { equity: null };
    function Reader() {
      const stats = usePortfolio("demo-1");
      box.equity = stats?.equity ?? null;
      return null;
    }

    tick("ETHUSDT", 3000);
    render(<Reader />);
    // cash 4,187.20 + 2 ETH @ 3,000
    expect(box.equity).toBeCloseTo(4187.2 + 6000, 1);

    tick("ETHUSDT", 3600);
    // cash 4,187.20 + 2 ETH @ 3,600
    expect(box.equity).toBeCloseTo(4187.2 + 7200, 1);
  });
});

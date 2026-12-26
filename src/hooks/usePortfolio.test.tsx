// This file intentionally mutates a box from inside render: counting renders is
// the whole point of the test. Scoped lint opt-out, test-only.
/* oxlint-disable react/immutability */

import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { usePortfolio } from "./usePortfolio";
import { useTradingStore } from "../store/useTradingStore";
import { useAuthStore } from "../store/useAuthStore";
import { SEED_TRADERS } from "../data/seedTraders";
import { SEED_TRADES } from "../data/seedTrades";
import { round2 } from "../utils/trading";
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
  useTradingStore.setState({
    prices: {},
    trades: SEED_TRADES,
    traders: SEED_TRADERS,
    connectionStatus: "live",
  });
  useAuthStore.setState({ activeTraderId: null });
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

describe("worked example end to end (TR-9)", () => {
  it("reproduces doc 02 section 6: +393.40 realized, 2 ETH avg 3,103.10, equity 11,387.20, +13.87%", () => {
    const registered = useTradingStore.getState().registerTrader({
      username: "worked_example",
      password: "secret",
      nickname: "WorkedExample",
    });
    expect(registered.ok).toBe(true);
    if (!registered.ok) return;
    const traderId = registered.trader.id;
    useAuthStore.setState({ activeTraderId: traderId });

    act(() => {
      const store = useTradingStore.getState();
      store.updatePrice("ETHUSDT", 3000, 0);
      expect(store.buy("ETHUSDT", 2).ok).toBe(true); // −6,006.00

      useTradingStore.getState().updatePrice("ETHUSDT", 3300, 0);
      expect(useTradingStore.getState().buy("ETHUSDT", 1).ok).toBe(true); // −3,303.30

      useTradingStore.getState().updatePrice("ETHUSDT", 3500, 0);
      expect(useTradingStore.getState().sell("ETHUSDT", 1).ok).toBe(true); // +3,496.50

      useTradingStore.getState().updatePrice("ETHUSDT", 3600, 0);
    });

    const box: { stats: ReturnType<typeof usePortfolio> } = { stats: null };
    function Reader() {
      box.stats = usePortfolio(traderId);
      return null;
    }
    render(<Reader />);

    const stats = box.stats!;
    expect(stats.cash).toBe(4187.2);
    expect(stats.openPositions).toBe(1);
    expect(stats.positions).toHaveLength(1);
    expect(stats.positions[0]).toMatchObject({
      symbol: "ETHUSDT",
      quantity: 2,
      currentPrice: 3600,
      value: 7200,
    });
    expect(round2(stats.positions[0].avgEntry)).toBe(3103.1);
    expect(round2(stats.positions[0].unrealizedPnl!)).toBe(993.8);
    expect(round2(stats.holdingsValue)).toBe(7200);
    expect(round2(stats.equity)).toBe(11387.2);
    expect(round2(stats.totalPnl)).toBe(1387.2); // 393.40 realized + 993.80 unrealized
    expect(Number(stats.returnPct.toFixed(2))).toBe(13.87);
    expect(stats.bestTrade?.side).toBe("SELL");
    expect(stats.bestTrade?.realizedPnL).toBe(393.4);
    expect(stats.worstTrade?.realizedPnL).toBe(393.4);
    expect(stats.winRate).toBe(100);
  });
});

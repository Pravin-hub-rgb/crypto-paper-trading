import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLeaderboard } from "./useLeaderboard";
import { useTradingStore } from "../store/useTradingStore";
import { DEFAULT_SETTINGS, type Trade, type Trader } from "../types/trading";

const ann: Trader = {
  id: "ann",
  username: "ann_name", // private — the board must never expose it
  password: "pw",
  nickname: "Ann",
  cash: 9000,
  resetCount: 0,
  joinedAt: 1,
  isDemo: false,
  settings: { ...DEFAULT_SETTINGS },
  watchlist: [],
};

// 10 BTC open → equity = 9,000 + 10 × price
const buy: Trade = {
  id: "b1",
  traderId: "ann",
  symbol: "BTCUSDT",
  side: "BUY",
  quantity: 10,
  price: 90,
  fee: 0.9,
  timestamp: "2026-12-25T00:00:00Z",
  realizedPnL: null,
};

const setPrice = (price: number) =>
  act(() => {
    useTradingStore.getState().updatePrice("BTCUSDT", price, 0);
  });

beforeEach(() => {
  vi.useFakeTimers();
  useTradingStore.setState({ traders: { ann }, trades: [buy], prices: {} });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useLeaderboard (TR-16, NFR-2)", () => {
  it("rebuilds immediately, then holds until the second passes", () => {
    const { result } = renderHook(() => useLeaderboard());
    // no price yet → the position counts as 0, equity is cash alone
    expect(result.current.rows[0].equity).toBe(9000);

    setPrice(100); // first change after mount → leading edge
    expect(result.current.rows[0].equity).toBe(10000); // 9,000 + 10 × 100

    // two more ticks inside the window → throttled, no rebuild yet
    setPrice(200);
    setPrice(300);
    expect(result.current.rows[0].equity).toBe(10000);

    // one trailing rebuild at the end of the window — with the LATEST price
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.rows[0].equity).toBe(12000); // 9,000 + 10 × 300
  });

  it("ignores store changes the ranking does not depend on", () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useLeaderboard();
    });
    const afterMount = renders;

    act(() => {
      useTradingStore.setState({ feedUpdating: true });
      useTradingStore.setState({ selectedSymbol: "ETHUSDT" });
    });

    expect(renders).toBe(afterMount);
    expect(result.current.rows[0].nickname).toBe("Ann");
  });

  it("stops watching and clears its pending rebuild on unmount", () => {
    const { unmount } = renderHook(() => useLeaderboard());

    setPrice(100); // leading run — nothing scheduled after it
    setPrice(200); // inside the window → one trailing rebuild pending
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

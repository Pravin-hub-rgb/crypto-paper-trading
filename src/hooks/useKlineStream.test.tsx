import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useKlineStream } from "./useKlineStream";
import type { KlineInterval } from "../services/binance";
import type { Candle } from "../types/charts";

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  readonly url: string;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  close() {
    this.closed = true;
  }

  // test helper — the server dropping us (unlike close(), this fires onclose)
  simulateDrop() {
    this.closed = true;
    this.onclose?.();
  }
}

const openSockets = () => MockWebSocket.instances.filter((ws) => !ws.closed);

beforeEach(() => {
  MockWebSocket.instances = [];
  vi.stubGlobal("WebSocket", MockWebSocket);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useKlineStream (TR-10)", () => {
  it("opens one socket and closes it on unmount", () => {
    const { unmount } = renderHook(() => useKlineStream("BTCUSDT", "1m", () => {}));

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(openSockets()).toHaveLength(1);

    unmount();
    expect(openSockets()).toHaveLength(0);
  });

  it("leaves exactly one socket open when the coin or timeframe changes", () => {
    const { rerender } = renderHook(
      ({ symbol, interval }: { symbol: string; interval: KlineInterval }) =>
        useKlineStream(symbol, interval, () => {}),
      { initialProps: { symbol: "BTCUSDT", interval: "1m" as KlineInterval } }
    );

    rerender({ symbol: "ETHUSDT", interval: "1m" as KlineInterval });
    rerender({ symbol: "ETHUSDT", interval: "5m" as KlineInterval });

    expect(MockWebSocket.instances).toHaveLength(3);
    expect(openSockets()).toHaveLength(1);
    expect(openSockets()[0].url).toContain("ethusdt@kline_5m");
  });

  it("keeps the callback working without reopening the socket when only the callback changes", () => {
    const onUpdate = vi.fn();
    const { rerender } = renderHook(
      ({ callback }: { callback: (candle: Candle, isFinal: boolean) => void }) =>
        useKlineStream("BTCUSDT", "1m", callback),
      { initialProps: { callback: onUpdate } }
    );

    const nextUpdate = vi.fn();
    rerender({ callback: nextUpdate });

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(openSockets()).toHaveLength(1);
  });
});

describe("useKlineStream reconnect (TR-11)", () => {
  it("reconnects with a growing delay after the socket drops", () => {
    vi.useFakeTimers();
    renderHook(() => useKlineStream("BTCUSDT", "1m", () => {}));
    expect(MockWebSocket.instances).toHaveLength(1);

    // first drop → retry after 1s
    act(() => MockWebSocket.instances[0].simulateDrop());
    act(() => vi.advanceTimersByTime(1000));
    expect(MockWebSocket.instances).toHaveLength(2);
    expect(openSockets()).toHaveLength(1);

    // second drop → the delay has grown to 2s
    act(() => MockWebSocket.instances[1].simulateDrop());
    act(() => vi.advanceTimersByTime(1999));
    expect(MockWebSocket.instances).toHaveLength(2);
    act(() => vi.advanceTimersByTime(1));
    expect(MockWebSocket.instances).toHaveLength(3);
  });

  it("never reconnects after unmount", () => {
    vi.useFakeTimers();
    const { unmount } = renderHook(() => useKlineStream("BTCUSDT", "1m", () => {}));

    unmount();
    act(() => vi.advanceTimersByTime(60_000));

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(openSockets()).toHaveLength(0);
  });

  it("signals onReconnect only after a real re-open, never on the first open (RES-3)", () => {
    vi.useFakeTimers();
    const onReconnect = vi.fn();
    renderHook(() => useKlineStream("BTCUSDT", "1m", () => {}, onReconnect));

    act(() => MockWebSocket.instances[0].onopen?.());
    expect(onReconnect).not.toHaveBeenCalled();

    // drop → backoff retry → second socket opens → backfill time
    act(() => MockWebSocket.instances[0].simulateDrop());
    act(() => vi.advanceTimersByTime(1000));
    act(() => MockWebSocket.instances[1].onopen?.());
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });
});

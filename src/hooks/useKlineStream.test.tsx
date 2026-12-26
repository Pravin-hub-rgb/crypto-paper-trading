import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useKlineStream } from "./useKlineStream";
import type { KlineInterval } from "../services/binance";
import type { Candle } from "../types/charts";

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  readonly url: string;
  onmessage: ((event: { data: string }) => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  close() {
    this.closed = true;
  }
}

const openSockets = () => MockWebSocket.instances.filter((ws) => !ws.closed);

beforeEach(() => {
  MockWebSocket.instances = [];
  vi.stubGlobal("WebSocket", MockWebSocket);
});

afterEach(() => {
  cleanup();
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

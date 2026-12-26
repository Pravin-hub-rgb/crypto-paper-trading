import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBinanceWebSocket } from "./useBinanceWebSocket";
import { useTradingStore } from "../store/useTradingStore";

class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static instances: MockWebSocket[] = [];

  readonly url: string;
  readyState = MockWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.();
  }

  // test helpers — the real events arrive from the network
  simulateOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  simulateDrop() {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.();
  }

  simulateMessage() {
    this.onmessage?.({
      data: JSON.stringify({ data: { s: "BTCUSDT", c: "100", o: "90" } }),
    });
  }
}

const status = () => useTradingStore.getState().connectionStatus;

beforeEach(() => {
  MockWebSocket.instances = [];
  vi.stubGlobal("WebSocket", MockWebSocket);
  useTradingStore.setState({ connectionStatus: "connecting" });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useBinanceWebSocket connection status (TR-11, RES-1)", () => {
  it("says connecting while a socket is opening, live only after a real onopen", () => {
    renderHook(() => useBinanceWebSocket(["BTCUSDT"]));

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(status()).toBe("connecting");

    act(() => MockWebSocket.instances[0].simulateOpen());
    expect(status()).toBe("live");
  });

  it("says reconnecting when the socket drops on its own", () => {
    renderHook(() => useBinanceWebSocket(["BTCUSDT"]));

    act(() => MockWebSocket.instances[0].simulateOpen());
    expect(status()).toBe("live");

    act(() => MockWebSocket.instances[0].simulateDrop());
    expect(status()).toBe("reconnecting");
  });

  it("reconnect() opens a fresh socket when the old one is closed", () => {
    const { result } = renderHook(() => useBinanceWebSocket(["BTCUSDT"]));

    act(() => MockWebSocket.instances[0].simulateOpen());
    act(() => MockWebSocket.instances[0].simulateDrop());
    act(() => result.current.reconnect());

    expect(MockWebSocket.instances).toHaveLength(2);
    expect(status()).toBe("connecting");
  });

  it("never double-connects while a socket is still opening", () => {
    const { result } = renderHook(() => useBinanceWebSocket(["BTCUSDT"]));

    act(() => result.current.reconnect());
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it("closing on unmount does not fake a dropped feed", () => {
    const { unmount } = renderHook(() => useBinanceWebSocket(["BTCUSDT"]));
    act(() => MockWebSocket.instances[0].simulateOpen());

    unmount();
    expect(status()).toBe("live");
  });

  it("treats a silent socket as a drop after 10 seconds and can reconnect", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useBinanceWebSocket(["BTCUSDT"]));
    act(() => MockWebSocket.instances[0].simulateOpen());
    expect(status()).toBe("live");

    // no message ever arrives → the watchdog closes the dead socket
    act(() => vi.advanceTimersByTime(11_000));
    expect(MockWebSocket.instances[0].readyState).toBe(MockWebSocket.CLOSED);
    expect(status()).toBe("reconnecting");

    // and the closed socket no longer blocks a fresh connection
    act(() => result.current.reconnect());
    expect(MockWebSocket.instances).toHaveLength(2);
    expect(status()).toBe("connecting");
  });

  it("any incoming message resets the stale watchdog", () => {
    vi.useFakeTimers();
    renderHook(() => useBinanceWebSocket(["BTCUSDT"]));
    const socket = MockWebSocket.instances[0];
    act(() => socket.simulateOpen());

    act(() => vi.advanceTimersByTime(9_000));
    act(() => socket.simulateMessage());
    act(() => vi.advanceTimersByTime(9_000));

    // 18s since the socket opened, but only 9s since the last message
    expect(status()).toBe("live");
    expect(socket.readyState).toBe(MockWebSocket.OPEN);
  });
});

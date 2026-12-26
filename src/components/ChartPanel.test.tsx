import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ChartPanel from "./ChartPanel";
import { fetchKlines } from "../services/binance";

// the chart itself is covered by its own wiring — here we care about data flow
vi.mock("lightweight-charts", () => ({
  createChart: () => ({
    addSeries: () => ({ setData: () => {}, update: () => {} }),
    applyOptions: () => {},
    remove: () => {},
  }),
  ColorType: { Solid: "solid" },
  CandlestickSeries: "Candlestick",
}));

vi.mock("../services/binance", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/binance")>();
  return { ...actual, fetchKlines: vi.fn().mockResolvedValue([]) };
});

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

beforeEach(() => {
  MockWebSocket.instances = [];
  vi.stubGlobal("WebSocket", MockWebSocket);
  vi.mocked(fetchKlines).mockClear();
});

const setVisibility = (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", {
    value: state,
    configurable: true,
  });
  document.dispatchEvent(new Event("visibilitychange"));
};

afterEach(() => {
  cleanup();
  setVisibility("visible");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ChartPanel backfill (TR-11, RES-3)", () => {
  it("loads history once, then reloads it after the socket reconnects", () => {
    vi.useFakeTimers();
    render(<ChartPanel />);

    // initial history fetch on mount
    expect(fetchKlines).toHaveBeenCalledTimes(1);

    // the very first open is not a reconnect — no extra fetch
    act(() => MockWebSocket.instances[0].onopen?.());
    expect(fetchKlines).toHaveBeenCalledTimes(1);

    // socket drops → backoff retry opens a fresh one
    act(() => MockWebSocket.instances[0].simulateDrop());
    act(() => vi.advanceTimersByTime(1000));
    expect(MockWebSocket.instances).toHaveLength(2);

    // the fresh socket opening means candles were missed → backfill from REST
    act(() => MockWebSocket.instances[1].onopen?.());
    expect(fetchKlines).toHaveBeenCalledTimes(2);
  });

  it("reloads recent candles when a hidden tab becomes visible again (RES-4)", () => {
    render(<ChartPanel />);
    expect(fetchKlines).toHaveBeenCalledTimes(1);

    // still visible → no reload
    setVisibility("visible");
    expect(fetchKlines).toHaveBeenCalledTimes(1);

    // tab hidden, then returns → catch up
    setVisibility("hidden");
    expect(fetchKlines).toHaveBeenCalledTimes(1);
    setVisibility("visible");
    expect(fetchKlines).toHaveBeenCalledTimes(2);
  });
});

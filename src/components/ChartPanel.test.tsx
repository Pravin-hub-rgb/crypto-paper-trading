import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ChartPanel from "./ChartPanel";
import { fetchKlines } from "../services/binance";

// the chart itself is covered by its own wiring — here we care about data flow
// capture every setData payload so tests can assert what hits the chart
const setDataCalls = vi.hoisted(() => [] as unknown[]);

vi.mock("lightweight-charts", () => ({
  createChart: () => ({
    addSeries: () => ({
      setData: (data: unknown) => setDataCalls.push(data),
      update: () => {},
    }),
    applyOptions: () => {},
    remove: () => {},
  }),
  ColorType: { Solid: "solid" },
  CandlestickSeries: "Candlestick",
  LineSeries: "Line",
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
  setDataCalls.length = 0;
  vi.stubGlobal("WebSocket", MockWebSocket);
  vi.mocked(fetchKlines).mockClear();
  vi.mocked(fetchKlines).mockResolvedValue([]);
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

describe("indicator toggles (TR-14)", () => {
  it("shows SMA20, RSI14 and MACD off by default, and each can be toggled", () => {
    render(<ChartPanel />);

    expect(screen.getByRole("button", { name: "SMA20" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "RSI14" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "MACD" }).getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "SMA20" }));
    expect(screen.getByRole("button", { name: "SMA20" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "RSI14" }));
    expect(screen.getByRole("button", { name: "RSI14" }).getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "MACD" }));
    expect(screen.getByRole("button", { name: "MACD" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("indicator times stay unique (TR-14 regression)", () => {
  it("never feeds duplicate times to setData when the same candle ticks repeatedly", async () => {
    // REST history: 30 candles where the last one is still forming (as Binance returns it)
    const history = Array.from({ length: 30 }, (_, i) => ({
      time: i * 60,
      open: 100 + i,
      high: 101 + i,
      low: 99 + i,
      close: 100 + i,
    }));
    vi.mocked(fetchKlines).mockResolvedValue(history);

    await act(async () => {
      render(<ChartPanel />);
    });

    // kline updates: several for the SAME forming candle, then the next one opens
    const send = (time: number, close: number) =>
      act(() => {
        MockWebSocket.instances[0].onmessage?.({
          data: JSON.stringify({
            k: { t: time * 1000, o: close, h: close, l: close, c: close, v: 1, T: time * 1000 + 59000, x: false },
          }),
        });
      });
    send(29 * 60, 130); // updates to the forming candle (same time as history's last)
    send(29 * 60, 131);
    send(30 * 60, 132); // new candle opens
    send(30 * 60, 133);

    // open the RSI pane — this is what crashed: setData got duplicate times
    fireEvent.click(screen.getByRole("button", { name: "RSI14" }));

    const indicatorData = setDataCalls.filter(
      (c): c is { time: number; value: number }[] =>
        Array.isArray(c) && c.length > 0 && typeof (c[0] as { value?: unknown }).value === "number",
    );
    expect(indicatorData.length).toBeGreaterThan(0);
    for (const points of indicatorData) {
      const times = points.map((p) => p.time);
      expect(new Set(times).size).toBe(times.length); // no duplicates
      for (let i = 1; i < times.length; i++) {
        expect(times[i]).toBeGreaterThan(times[i - 1]); // strictly ascending
      }
    }
  });
});

describe("chart text summary (TR-19, NFR-3)", () => {
  it("offers a text summary of the loaded candles to screen readers", async () => {
    // three history candles; the last is the "forming" one, so it is shown
    const history = [0, 1, 2].map((i) => ({
      time: i * 60,
      open: 100 + i,
      high: 101 + i,
      low: 99 + i,
      close: 100 + i,
    }));
    vi.mocked(fetchKlines).mockResolvedValue(history);

    await act(async () => {
      render(<ChartPanel />);
    });

    const summary = screen.getByText(
      (content, element) =>
        element?.tagName === "P" && /Latest candle/.test(content),
    );
    expect(summary.textContent).toContain("chart, 3 candles loaded");
    expect(summary.textContent).toContain("open 102");
    expect(summary.textContent).toContain("close 102");
  });
});

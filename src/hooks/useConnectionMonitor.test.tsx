import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useConnectionMonitor } from "./useConnectionMonitor";
import { useTradingStore } from "../store/useTradingStore";

beforeEach(() => {
  vi.useFakeTimers();
  useTradingStore.setState({ connectionStatus: "connecting" });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const setStatus = (status: "connecting" | "live" | "reconnecting" | "offline") =>
  act(() => {
    useTradingStore.setState({ connectionStatus: status });
  });

describe("useConnectionMonitor (TR-11, RES-1/RES-2)", () => {
  it("schedules a retry about 1s after the feed drops", () => {
    const reconnect = vi.fn();
    renderHook(() => useConnectionMonitor(reconnect));

    setStatus("reconnecting");
    expect(reconnect).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(reconnect).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(reconnect).toHaveBeenCalledTimes(1);
  });

  it("grows the delay on repeated drops and resets it once the feed is live", () => {
    const reconnect = vi.fn();
    renderHook(() => useConnectionMonitor(reconnect));

    // first drop → 1s
    setStatus("reconnecting");
    act(() => vi.advanceTimersByTime(1000));
    expect(reconnect).toHaveBeenCalledTimes(1);

    // retry fails → second drop → 2s
    setStatus("connecting");
    setStatus("reconnecting");
    act(() => vi.advanceTimersByTime(1999));
    expect(reconnect).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1));
    expect(reconnect).toHaveBeenCalledTimes(2);

    // feed healthy again → backoff history is forgotten
    setStatus("live");
    setStatus("reconnecting");
    act(() => vi.advanceTimersByTime(1000));
    expect(reconnect).toHaveBeenCalledTimes(3);
  });

  it("goes offline with the network and retries as soon as it is back", () => {
    const reconnect = vi.fn();
    renderHook(() => useConnectionMonitor(reconnect));

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(useTradingStore.getState().connectionStatus).toBe("offline");

    // no retries while there is no network
    act(() => vi.advanceTimersByTime(60_000));
    expect(reconnect).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(reconnect).toHaveBeenCalledTimes(1);
  });

  it("does not touch a healthy feed when the network blips", () => {
    const reconnect = vi.fn();
    setStatus("live");
    renderHook(() => useConnectionMonitor(reconnect));

    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(reconnect).not.toHaveBeenCalled();
    expect(useTradingStore.getState().connectionStatus).toBe("live");
  });
});

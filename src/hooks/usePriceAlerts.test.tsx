import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePriceAlerts } from "./usePriceAlerts";
import { useTradingStore, type Price } from "../store/useTradingStore";
import { useAuthStore } from "../store/useAuthStore";
import { useToastStore } from "../store/useToastStore";
import { beep } from "../utils/sound";
import type { AlertDirection, Symbol } from "../types/trading";

// TR-17 (SET-3): the sound is a side effect — assert the call, not the audio
vi.mock("../utils/sound", () => ({ beep: vi.fn() }));

const setVisibility = (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", {
    value: state,
    configurable: true,
  });
  document.dispatchEvent(new Event("visibilitychange"));
};

const setPrices = (prices: Partial<Record<Symbol, Price>>) =>
  act(() => {
    useTradingStore.setState({ prices });
  });

const addAlert = (symbol: Symbol, target: number, direction: AlertDirection) => {
  const result = useTradingStore
    .getState()
    .addAlert({ symbol, target, direction });
  if (!result.ok) throw new Error("addAlert setup failed");
  return result.alert;
};

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ activeTraderId: "demo-1" });
  useTradingStore.setState({ alerts: [], prices: {} });
  useToastStore.setState({ message: null });
});

afterEach(() => {
  cleanup();
  setVisibility("visible");
  vi.unstubAllGlobals();
});

describe("usePriceAlerts (TR-15, ALERT-2/ALERT-4)", () => {
  it("fires an above alert exactly once when the price crosses", () => {
    addAlert("BTCUSDT", 70000, "ABOVE");
    renderHook(() => usePriceAlerts());

    setPrices({ BTCUSDT: { price: 70001, changePct24h: 0 } });

    expect(useToastStore.getState().message).toBe("BTC went above 70,000");
    expect(useTradingStore.getState().alerts[0].enabled).toBe(false);

    // the next tick beyond the target stays silent — it fires once
    useToastStore.setState({ message: null });
    setPrices({ BTCUSDT: { price: 70500, changePct24h: 0 } });
    expect(useToastStore.getState().message).toBeNull();
  });

  it("fires a below alert when the price drops to the target", () => {
    addAlert("ETHUSDT", 3000, "BELOW");
    renderHook(() => usePriceAlerts());

    setPrices({ ETHUSDT: { price: 2999, changePct24h: 0 } });

    expect(useToastStore.getState().message).toBe("ETH went below 3,000");
    expect(useTradingStore.getState().alerts[0].enabled).toBe(false);
  });

  it("keeps a hidden crossing for the return, with the away wording", () => {
    addAlert("BTCUSDT", 70000, "ABOVE");
    renderHook(() => usePriceAlerts());

    // crossed while hidden → no toast yet, the alert stays armed (ALERT-4)
    setVisibility("hidden");
    setPrices({ BTCUSDT: { price: 70001, changePct24h: 0 } });
    expect(useToastStore.getState().message).toBeNull();
    expect(useTradingStore.getState().alerts[0].enabled).toBe(true);

    // the tab returns, then the first fresh tick reports the crossing
    setVisibility("visible");
    setPrices({ BTCUSDT: { price: 70002, changePct24h: 0 } });
    expect(useToastStore.getState().message).toBe(
      "BTC went above 70,000 while you were away",
    );
    expect(useTradingStore.getState().alerts[0].enabled).toBe(false);
  });

  it("ignores alerts that belong to another trader", () => {
    const alert = addAlert("BTCUSDT", 70000, "ABOVE");
    // pretend it belongs to someone else
    useTradingStore.setState({
      alerts: [{ ...alert, traderId: "someone-else" }],
    });
    renderHook(() => usePriceAlerts());

    setPrices({ BTCUSDT: { price: 70001, changePct24h: 0 } });

    expect(useToastStore.getState().message).toBeNull();
    expect(useTradingStore.getState().alerts[0].enabled).toBe(true);
  });

  it("ignores a paused alert", () => {
    const alert = addAlert("BTCUSDT", 70000, "ABOVE");
    useTradingStore.getState().setAlertEnabled(alert.id, false);
    renderHook(() => usePriceAlerts());

    setPrices({ BTCUSDT: { price: 70001, changePct24h: 0 } });

    expect(useToastStore.getState().message).toBeNull();
    expect(useTradingStore.getState().alerts[0].enabled).toBe(false);
  });

  it("shows a browser notification when permission is granted", () => {
    const notification = Object.assign(vi.fn(), { permission: "granted" });
    vi.stubGlobal("Notification", notification);
    addAlert("BTCUSDT", 70000, "ABOVE");
    renderHook(() => usePriceAlerts());

    setPrices({ BTCUSDT: { price: 70001, changePct24h: 0 } });

    expect(notification).toHaveBeenCalledWith("Price alert", {
      body: "BTC went above 70,000",
    });
    expect(useToastStore.getState().message).toBe("BTC went above 70,000");
  });

  it("beeps when the firing trader has sounds on (SET-3)", () => {
    useTradingStore.getState().updateSettings("demo-1", { alertSound: true });
    addAlert("BTCUSDT", 70000, "ABOVE");
    renderHook(() => usePriceAlerts());

    setPrices({ BTCUSDT: { price: 70001, changePct24h: 0 } });

    expect(beep).toHaveBeenCalledTimes(1);
    expect(useToastStore.getState().message).toBe("BTC went above 70,000");
  });

  it("stays quiet when the trader turned sounds off (SET-3)", () => {
    useTradingStore.getState().updateSettings("demo-1", {
      alertSound: false,
    });
    addAlert("BTCUSDT", 70000, "ABOVE");
    renderHook(() => usePriceAlerts());

    setPrices({ BTCUSDT: { price: 70001, changePct24h: 0 } });

    expect(beep).not.toHaveBeenCalled();
    // only the sound is gated — the toast still carries the alert
    expect(useToastStore.getState().message).toBe("BTC went above 70,000");
  });
});

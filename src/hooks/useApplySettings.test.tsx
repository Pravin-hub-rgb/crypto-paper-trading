import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useApplySettings } from "./useApplySettings";
import { useAuthStore } from "../store/useAuthStore";
import { useTradingStore } from "../store/useTradingStore";

const isDark = () => document.documentElement.classList.contains("dark");

beforeEach(() => {
  document.documentElement.className = ""; // jsdom doesn't ship index.html's class
  useAuthStore.setState({ activeTraderId: "demo-1" });
  useTradingStore.setState({ selectedSymbol: "BTCUSDT" });
  // seeds start dark/on/BTC — restore in case an earlier test flipped them
  useTradingStore.getState().updateSettings("demo-1", {
    theme: "dark",
    defaultSymbol: "BTCUSDT",
    alertSound: true,
  });
});

afterEach(() => {
  cleanup();
});

describe("useApplySettings (TR-17, SET-1/SET-2)", () => {
  it("rides the html element in the trader's theme", () => {
    renderHook(() => useApplySettings());
    expect(isDark()).toBe(true); // seed default is dark

    act(() => {
      useTradingStore.getState().updateSettings("demo-1", { theme: "light" });
    });
    expect(isDark()).toBe(false);

    act(() => {
      useAuthStore.setState({ activeTraderId: null }); // logged out → dark
    });
    expect(isDark()).toBe(true);
  });

  it("stays dark while nobody is signed in", () => {
    useAuthStore.setState({ activeTraderId: null });

    renderHook(() => useApplySettings());

    expect(isDark()).toBe(true);
  });

  it("opens on the trader's default coin when they sign in", () => {
    useTradingStore.getState().updateSettings("demo-1", {
      defaultSymbol: "SOLUSDT",
    });

    renderHook(() => useApplySettings());
    expect(useTradingStore.getState().selectedSymbol).toBe("SOLUSDT");

    // switching account switches to that account's default (demo-2: BTCUSDT)
    act(() => {
      useAuthStore.setState({ activeTraderId: "demo-2" });
    });
    expect(useTradingStore.getState().selectedSymbol).toBe("BTCUSDT");
  });

  it("does not yank the visible coin when only the setting changes", () => {
    renderHook(() => useApplySettings());

    act(() => {
      useTradingStore.getState().setSelectedSymbol("ETHUSDT");
    });
    act(() => {
      useTradingStore.getState().updateSettings("demo-1", {
        defaultSymbol: "SOLUSDT",
      });
    });

    // SET-2 applies on the next open, not mid-session
    expect(useTradingStore.getState().selectedSymbol).toBe("ETHUSDT");
  });
});

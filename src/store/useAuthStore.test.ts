import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "./useAuthStore";

const AUTH_STORAGE_KEY = "trading-dashboard-auth";

const getState = () => useAuthStore.getState();

beforeEach(() => {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  useAuthStore.setState({ activeTraderId: null });
});

describe("logIn", () => {
  it("logs in with the correct credentials", () => {
    const result = getState().logIn("trader_a", "demo123");

    expect(result).toEqual({ ok: true });
    expect(getState().activeTraderId).toBe("demo-1");
  });

  it("matches the username case-insensitively", () => {
    expect(getState().logIn("Trader_A", "demo123").ok).toBe(true);
    expect(getState().logIn("  TRADER_A ", "demo123").ok).toBe(true);
    expect(getState().activeTraderId).toBe("demo-1");
  });

  it("rejects a wrong password and stays logged out", () => {
    const result = getState().logIn("trader_a", "wrong-password");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("Username or password is incorrect.");
    expect(getState().activeTraderId).toBeNull();
  });

  it("rejects an unknown username without crashing", () => {
    const result = getState().logIn("nobody", "demo123");

    expect(result.ok).toBe(false);
    expect(getState().activeTraderId).toBeNull();
  });

  it("does not leak whether the username or the password was wrong", () => {
    const wrongPassword = getState().logIn("trader_a", "nope");
    const wrongUsername = getState().logIn("nobody", "nope");

    expect(wrongPassword).toEqual(wrongUsername);
  });
});

describe("logInAsTrader (demo login)", () => {
  it("logs straight in as a seeded demo trader", () => {
    getState().logInAsTrader("demo-1");

    expect(getState().activeTraderId).toBe("demo-1");
  });

  it("survives a refresh by being written to localStorage", () => {
    getState().logInAsTrader("demo-2");

    const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) ?? "{}");
    expect(stored.state.activeTraderId).toBe("demo-2");
  });
});

describe("logout", () => {
  it("clears the session", () => {
    getState().logIn("trader_a", "demo123");
    expect(getState().activeTraderId).toBe("demo-1");

    getState().logout();

    expect(getState().activeTraderId).toBeNull();
  });
});

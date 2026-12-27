import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Settings from "./Settings";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { SEED_TRADERS } from "../../data/seedTraders";
import { SEED_TRADES } from "../../data/seedTrades";
import { DEFAULT_SETTINGS } from "../../types/trading";
import { AUTH_STORAGE_KEY, TRADING_STORAGE_KEY } from "../../constants/storage";

beforeEach(() => {
  document.documentElement.className = "";
  localStorage.removeItem(TRADING_STORAGE_KEY);
  localStorage.removeItem(AUTH_STORAGE_KEY);
  useTradingStore.setState({
    traders: SEED_TRADERS,
    trades: SEED_TRADES,
    selectedSymbol: "BTCUSDT",
  });
  useAuthStore.setState({ activeTraderId: "demo-1" });
});

afterEach(() => {
  cleanup();
});

const demo1 = () => useTradingStore.getState().traders["demo-1"];

describe("Settings screen (TR-17, SET-1 to SET-4)", () => {
  it("switches the theme and remembers it on the trader (SET-1)", () => {
    render(<Settings />);

    const dark = screen.getByRole("button", { name: "Dark" });
    const light = screen.getByRole("button", { name: "Light" });
    expect(dark.getAttribute("aria-pressed")).toBe("true");
    expect(light.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(light);

    expect(demo1().settings.theme).toBe("light");
    expect(light.getAttribute("aria-pressed")).toBe("true");
    expect(dark.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(dark);
    expect(demo1().settings.theme).toBe("dark");
  });

  it("sets the default coin the dashboard opens on (SET-2)", () => {
    render(<Settings />);

    const select = screen.getByLabelText("Default coin") as HTMLSelectElement;
    expect(select.value).toBe("BTCUSDT");

    fireEvent.change(select, { target: { value: "SOLUSDT" } });

    expect(demo1().settings.defaultSymbol).toBe("SOLUSDT");
    // only the setting moves here — the visible coin is applied on next open
    expect(useTradingStore.getState().selectedSymbol).toBe("BTCUSDT");
  });

  it("turns the alert sound off and back on (SET-3)", () => {
    render(<Settings />);

    const on = screen.getByRole("button", { name: "On" });
    const off = screen.getByRole("button", { name: "Off" });
    expect(on.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(off);
    expect(demo1().settings.alertSound).toBe(false);
    expect(off.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(on);
    expect(demo1().settings.alertSound).toBe(true);
    expect(on.getAttribute("aria-pressed")).toBe("true");
  });

  it("changes the nickname and confirms the save (SET-4)", () => {
    render(<Settings />);

    const input = screen.getByLabelText("Nickname") as HTMLInputElement;
    expect(input.value).toBe("Trader A");

    fireEvent.change(input, { target: { value: "  Priya  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save nickname" }));

    expect(demo1().nickname).toBe("Priya"); // trimmed
    expect(screen.getByText("Nickname saved.")).toBeTruthy();
    expect(screen.getByLabelText("Nickname")).toHaveProperty(
      "value",
      "Priya",
    );
  });

  it("rejects a nickname another trader owns (AUTH-6)", () => {
    render(<Settings />);

    // demo-4 owns "CryptoRaj" — case-insensitive per the store
    fireEvent.change(screen.getByLabelText("Nickname"), {
      target: { value: "cryptoraj" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save nickname" }));

    expect(screen.getByText("Nickname is already taken.")).toBeTruthy();
    expect(demo1().nickname).toBe("Trader A"); // unchanged
    expect(screen.queryByText("Nickname saved.")).toBeNull();
  });

  it("allows saving your own nickname unchanged (AUTH-6, done-when)", () => {
    render(<Settings />);

    fireEvent.click(screen.getByRole("button", { name: "Save nickname" }));

    expect(screen.getByText("Nickname saved.")).toBeTruthy();
    expect(demo1().nickname).toBe("Trader A");
  });

  it("rejects an empty nickname", () => {
    render(<Settings />);

    fireEvent.change(screen.getByLabelText("Nickname"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save nickname" }));

    expect(screen.getByText("Nickname cannot be empty.")).toBeTruthy();
    expect(demo1().nickname).toBe("Trader A");
  });

  it("shows the username as fixed, with no field to edit it (AUTH-6)", () => {
    render(<Settings />);

    // demo-1's username renders as text only — there is no username input
    expect(screen.getByText("trader_a")).toBeTruthy();
    expect(screen.queryByLabelText("Username")).toBeNull();
  });
});

/** A resettable user account (demo accounts are guarded out of resets). */
const seedUser = () => {
  useTradingStore.setState({
    traders: {
      ...SEED_TRADERS,
      "user-1": {
        id: "user-1",
        username: "me",
        password: "pw",
        nickname: "Me",
        cash: 7500,
        resetCount: 0,
        joinedAt: 1,
        isDemo: false,
        settings: { ...DEFAULT_SETTINGS },
        watchlist: [],
      },
    },
    trades: [
      ...SEED_TRADES,
      {
        id: "u1",
        traderId: "user-1",
        symbol: "ETHUSDT",
        side: "BUY",
        quantity: 1,
        price: 3000,
        fee: 3,
        timestamp: "2026-12-01T00:00:00Z",
        realizedPnL: null,
      },
    ],
  });
  useAuthStore.setState({ activeTraderId: "user-1" });
};

const userTrades = () =>
  useTradingStore.getState().trades.filter((t) => t.traderId === "user-1");

describe("danger zone (TR-18, SET-5/SET-6)", () => {
  it("resets the account only after confirming (SET-5)", () => {
    seedUser();
    render(<Settings />);

    fireEvent.click(screen.getByRole("button", { name: "Reset account" }));

    // the dialog is up — and nothing has happened yet
    const dialog = screen.getByRole("alertdialog", {
      name: "Reset your account?",
    });
    expect(useTradingStore.getState().traders["user-1"].cash).toBe(7500);

    fireEvent.click(
      within(dialog).getByRole("button", { name: "Reset account" }),
    );

    expect(screen.queryByRole("alertdialog")).toBeNull();
    const me = useTradingStore.getState().traders["user-1"];
    expect(me.cash).toBe(10000);
    expect(me.resetCount).toBe(1);
    expect(userTrades()).toEqual([]);
    expect(SEED_TRADES.length).toBeGreaterThan(0); // other traders keep theirs
    expect(
      useTradingStore.getState().trades.filter((t) => t.traderId === "demo-1"),
    ).toHaveLength(
      SEED_TRADES.filter((t) => t.traderId === "demo-1").length,
    );
  });

  it("changes nothing when the reset is cancelled", () => {
    seedUser();
    render(<Settings />);

    fireEvent.click(screen.getByRole("button", { name: "Reset account" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(useTradingStore.getState().traders["user-1"].cash).toBe(7500);
    expect(useTradingStore.getState().traders["user-1"].resetCount).toBe(0);
    expect(userTrades()).toHaveLength(1);
  });

  it("wipes storage and logs out only after confirming (SET-6)", () => {
    localStorage.setItem(TRADING_STORAGE_KEY, '{"state":{}}');
    localStorage.setItem(AUTH_STORAGE_KEY, '{"state":{}}');
    render(<Settings />);

    fireEvent.click(screen.getByRole("button", { name: "Clear all data" }));

    expect(
      screen.getByRole("alertdialog", { name: "Clear all data?" }),
    ).toBeTruthy();
    // still intact while the dialog waits
    expect(localStorage.getItem(TRADING_STORAGE_KEY)).not.toBeNull();
    expect(useAuthStore.getState().activeTraderId).toBe("demo-1");

    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Clear all data",
      }),
    );

    expect(localStorage.getItem(TRADING_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(useAuthStore.getState().activeTraderId).toBeNull();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("keeps everything when the clear is cancelled with Escape", () => {
    localStorage.setItem(TRADING_STORAGE_KEY, '{"state":{}}');
    render(<Settings />);

    fireEvent.click(screen.getByRole("button", { name: "Clear all data" }));
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(localStorage.getItem(TRADING_STORAGE_KEY)).not.toBeNull();
    expect(useAuthStore.getState().activeTraderId).toBe("demo-1");
  });

  it("disables the reset button for demo accounts", () => {
    render(<Settings />); // beforeEach: demo-1 is active

    const reset = screen.getByRole("button", {
      name: "Reset account",
    }) as HTMLButtonElement;
    expect(reset.disabled).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Clear all data" }) as HTMLButtonElement)
        .disabled,
    ).toBe(false); // clearing works for everyone
  });
});

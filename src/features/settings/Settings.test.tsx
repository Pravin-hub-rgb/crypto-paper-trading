import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Settings from "./Settings";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { SEED_TRADERS } from "../../data/seedTraders";

beforeEach(() => {
  document.documentElement.className = "";
  useTradingStore.setState({
    traders: SEED_TRADERS,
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

    // demo-2 owns "Trader B" — case-insensitive per the store
    fireEvent.change(screen.getByLabelText("Nickname"), {
      target: { value: "trader b" },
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

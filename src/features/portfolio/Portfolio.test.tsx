import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Portfolio from "./Portfolio";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { SEED_TRADERS } from "../../data/seedTraders";
import { SEED_TRADES } from "../../data/seedTrades";

// vitest runs without globals, so RTL cannot register its own auto-cleanup
afterEach(() => {
  cleanup();
});

beforeEach(() => {
  useTradingStore.setState({
    traders: { ...SEED_TRADERS },
    trades: SEED_TRADES,
    prices: {},
    selectedSymbol: "BTCUSDT",
    tradeSide: "BUY",
    connectionStatus: "live",
    feedUpdating: false,
  });
  // demo-6 has no trades; demo-1 has the worked example
  useAuthStore.setState({ activeTraderId: "demo-6" });
});

function renderPortfolio() {
  return render(
    <MemoryRouter>
      <Portfolio />
    </MemoryRouter>,
  );
}

describe("empty portfolio (EMP-1)", () => {
  it("shows the first-use message with a way to make a trade", () => {
    renderPortfolio();

    expect(
      screen.getByText("No trades yet. Pick a coin and make your first buy."),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Make your first trade" })).toBeTruthy();
  });

  it("is replaced by the real portfolio once the trader has trades", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    renderPortfolio();

    expect(
      screen.queryByText("No trades yet. Pick a coin and make your first buy."),
    ).toBeNull();
    expect(screen.getByText("Cash")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Open positions" })).toBeTruthy();
  });
});

describe("welcome note (EMP-4)", () => {
  it("shows on first visit and never returns after dismissal", () => {
    const { unmount } = renderPortfolio();

    expect(screen.getByLabelText("Welcome")).toBeTruthy();
    expect(screen.getByText(/All the money here is fake/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByLabelText("Welcome")).toBeNull();
    expect(
      useTradingStore.getState().traders["demo-6"].settings.welcomeDismissed,
    ).toBe(true);

    // "refresh" — a fresh mount reads the same store: still gone
    unmount();
    renderPortfolio();
    expect(screen.queryByLabelText("Welcome")).toBeNull();
  });

  it("is per trader: dismissing it does not hide it for others", () => {
    renderPortfolio();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    cleanup();

    useAuthStore.setState({ activeTraderId: "demo-7" });
    renderPortfolio();
    expect(screen.getByLabelText("Welcome")).toBeTruthy();
  });
});

describe("sell action on positions (TR-9)", () => {
  it("Sell selects that coin and opens the Sell side of the trade panel", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    renderPortfolio();

    fireEvent.click(screen.getByRole("link", { name: "Sell ETH" }));

    expect(useTradingStore.getState().selectedSymbol).toBe("ETHUSDT");
    expect(useTradingStore.getState().tradeSide).toBe("SELL");
  });
});

describe("stale prices (TR-11, RES-1)", () => {
  beforeEach(() => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    useTradingStore.setState({
      prices: { ETHUSDT: { price: 3300, changePct24h: 0 } },
    });
  });

  it("greys price-derived numbers with a stale marker while the feed is down", () => {
    useTradingStore.setState({ connectionStatus: "reconnecting" });
    renderPortfolio();

    // summary: Total equity is live-derived → greyed and marked
    const equityValue = screen.getByText("Total equity").nextElementSibling!;
    expect(equityValue.className).toContain("opacity-50");
    expect(
      screen.getByText("Total equity").closest("div")!.getAttribute("title"),
    ).toBe("Stale price — the feed is down");

    // Cash is not price-derived → stays untouched
    const cashValue = screen.getByText("Cash").nextElementSibling!;
    expect(cashValue.className).not.toContain("opacity-50");

    // position row: current price / value / P&L cells go grey
    const row = screen.getByRole("link", { name: "Sell ETH" }).closest("tr")!;
    expect(row.getAttribute("title")).toBe("Stale price — the feed is down");
    expect(row.textContent).toContain("3,300.00");
  });

  it("shows the same numbers normally again once the feed is live", () => {
    renderPortfolio();

    const equityValue = screen.getByText("Total equity").nextElementSibling!;
    expect(equityValue.className).not.toContain("opacity-50");
    expect(
      screen.getByText("Total equity").closest("div")!.getAttribute("title"),
    ).toBeNull();

    const row = screen.getByRole("link", { name: "Sell ETH" }).closest("tr")!;
    expect(row.getAttribute("title")).toBeNull();
  });
});

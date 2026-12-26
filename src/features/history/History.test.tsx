import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import History from "./History";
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
    connectionStatus: "live",
  });
  // demo-1 has the worked example (3 trades); demo-6 has none
  useAuthStore.setState({ activeTraderId: "demo-1" });
});

function renderHistory() {
  return render(
    <MemoryRouter>
      <History />
    </MemoryRouter>,
  );
}

/** data rows only — row 0 is the table header */
const dataRows = () => screen.getAllByRole("row").slice(1);

describe("trade history list (TR-12, HIST-1)", () => {
  it("shows the trader's trades newest first", () => {
    renderHistory();

    const rows = dataRows();
    expect(rows).toHaveLength(3);

    // demo-1: BUY 1 Dec, BUY 5 Dec, SELL 10 Dec → the 10 Dec sell comes first
    expect(rows[0].textContent).toContain("SELL");
    expect(rows[0].textContent).toContain("3,500.00");
    expect(rows[1].textContent).toContain("3,300.00");
    expect(rows[2].textContent).toContain("3,000.00");
    expect(rows[2].textContent).toContain("BUY");
  });

  it("shows realized P&L on sells and -- on buys", () => {
    renderHistory();

    const [sellRow, buyRow] = dataRows();
    expect(sellRow.textContent).toContain("+393.40");
    expect(buyRow.textContent).toContain("--");
  });

  it("lists only the active trader's trades, with all HIST-1 columns", () => {
    renderHistory();

    // header + demo-1's 3 trades — nobody else's
    expect(screen.getAllByRole("row")).toHaveLength(4);
    expect(screen.getByText("Time")).toBeTruthy();
    expect(screen.getByText("Fee")).toBeTruthy();
    expect(screen.getByText("Realized P&L")).toBeTruthy();
    expect(screen.queryByText("BTC")).toBeNull(); // BTC trades belong to demo-2/8
  });
});

describe("empty history (TR-12, EMP-2)", () => {
  it("shows a friendly message instead of an empty table", () => {
    useAuthStore.setState({ activeTraderId: "demo-6" });
    renderHistory();

    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/No trades yet/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Make your first trade" })).toBeTruthy();
  });
});

describe("history filters (TR-12, HIST-2)", () => {
  it("narrows the list as filters are combined", () => {
    renderHistory();
    expect(dataRows()).toHaveLength(3);

    // side = SELL → just the one sell
    fireEvent.change(screen.getByLabelText("Side"), { target: { value: "SELL" } });
    expect(dataRows()).toHaveLength(1);
    expect(dataRows()[0].textContent).toContain("+393.40");

    // + a date range that excludes it → no matches, but the controls stay up
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-11" } });
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("No trades match these filters.")).toBeTruthy();
    expect(screen.getByLabelText("Side")).toBeTruthy();
  });

  it("offers only the coins this trader actually traded and filters by coin", () => {
    // demo-5 bought ETH, BNB and DOGE
    useAuthStore.setState({ activeTraderId: "demo-5" });
    renderHistory();

    const coin = screen.getByLabelText("Coin") as HTMLSelectElement;
    // same coins as the trader's trades (order follows the newest-first list)
    expect([...coin.options].map((option) => option.value).sort()).toEqual(
      ["", "BNBUSDT", "DOGEUSDT", "ETHUSDT"].sort(),
    );

    fireEvent.change(coin, { target: { value: "BNBUSDT" } });
    expect(dataRows()).toHaveLength(1);
    expect(dataRows()[0].textContent).toContain("BNB");
  });

  it("filters profit and loss on the Result select", () => {
    renderHistory();

    fireEvent.change(screen.getByLabelText("Result"), { target: { value: "profit" } });
    expect(dataRows()).toHaveLength(1);
    expect(dataRows()[0].textContent).toContain("+393.40");

    // demo-1 has no losing sell → nothing matches
    fireEvent.change(screen.getByLabelText("Result"), { target: { value: "loss" } });
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("No trades match these filters.")).toBeTruthy();
  });
});

import { cleanup, render, screen } from "@testing-library/react";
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

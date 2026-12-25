import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Dashboard from "./Dashboard";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { useToastStore } from "../../store/useToastStore";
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
  });
  useAuthStore.setState({ activeTraderId: "demo-1" });
  useToastStore.setState({ message: null });
});

const setPrice = (symbol: "ETHUSDT", price: number) =>
  act(() => {
    useTradingStore.getState().updatePrice(symbol, price, 0);
  });

const pickEth = () => fireEvent.click(screen.getByRole("button", { name: "ETHUSDT" }));

const typeQuantity = (value: string) =>
  fireEvent.change(screen.getByLabelText(/Quantity/i), { target: { value } });

const confirmButton = () =>
  screen.getByRole("button", { name: /confirm order/i }) as HTMLButtonElement;

describe("trade panel (TR-8)", () => {
  it("keeps Confirm disabled until the selected coin's price has loaded", () => {
    render(<Dashboard />);
    expect(confirmButton().disabled).toBe(true);

    // a price for another coin does not unlock it
    setPrice("ETHUSDT", 3300);
    expect(confirmButton().disabled).toBe(true);

    pickEth();
    expect(confirmButton().disabled).toBe(false);
  });

  it("shows live price, fee, total and available cash for the order", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3300);
    typeQuantity("0.5");

    expect(screen.getByText("3,300.00")).toBeTruthy();
    expect(screen.getByText("fee (0.1%) 1.65")).toBeTruthy();
    expect(screen.getByText("Total: 1,651.65")).toBeTruthy();
    expect(screen.getByText("Available: 4,187.20")).toBeTruthy();
  });

  it("buys through the store action, clears the input and shows the toast", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3300);
    typeQuantity("0.5");

    fireEvent.click(confirmButton());

    expect(useTradingStore.getState().traders["demo-1"].cash).toBe(2535.55);
    expect(useTradingStore.getState().trades).toHaveLength(SEED_TRADES.length + 1);
    expect(useTradingStore.getState().trades.at(-1)).toMatchObject({
      traderId: "demo-1",
      symbol: "ETHUSDT",
      side: "BUY",
      quantity: 0.5,
      price: 3300,
    });
    expect((screen.getByLabelText(/Quantity/i) as HTMLInputElement).value).toBe("");
    expect(useToastStore.getState().message).toBe("Bought 0.5 ETH @ 3,300.00");
  });

  it("shows an inline error for an invalid quantity without changing cash", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3300);
    typeQuantity("0.0000001");

    fireEvent.click(confirmButton());

    expect(screen.getByText("Quantity can have up to 6 decimal places.")).toBeTruthy();
    expect(useTradingStore.getState().traders["demo-1"].cash).toBe(4187.2);
    expect(useTradingStore.getState().trades).toHaveLength(SEED_TRADES.length);
  });
});

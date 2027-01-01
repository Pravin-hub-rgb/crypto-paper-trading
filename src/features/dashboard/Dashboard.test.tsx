import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Dashboard from "./Dashboard";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { useToastStore } from "../../store/useToastStore";
import { SEED_TRADERS } from "../../data/seedTraders";
import { SEED_TRADES } from "../../data/seedTrades";
import { DEFAULT_SETTINGS, type Trade, type Trader } from "../../types/trading";

// vitest runs without globals, so RTL cannot register its own auto-cleanup
afterEach(() => {
  cleanup();
});

beforeEach(() => {
  useTradingStore.setState({
    traders: { ...SEED_TRADERS },
    trades: SEED_TRADES,
    alerts: [],
    prices: {},
    selectedSymbol: "BTCUSDT",
    tradeSide: "BUY",
    connectionStatus: "live",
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
  screen.getByRole("button", { name: /confirm (buy|sell)/i }) as HTMLButtonElement;

// the side column is tabbed now: switch to a panel before testing it
const openSideTab = (label: string) =>
  fireEvent.click(screen.getByRole("button", { name: label }));

describe("trade panel (TR-8)", () => {
  it("keeps Confirm disabled until the selected coin's price has loaded", () => {
    render(<Dashboard />);
    expect(confirmButton().disabled).toBe(true);

    // a price for another coin does not unlock it
    setPrice("ETHUSDT", 3300);
    expect(confirmButton().disabled).toBe(true);

    pickEth();
    expect(confirmButton().disabled).toBe(true); // still no quantity

    typeQuantity("0.5");
    expect(confirmButton().disabled).toBe(false);
  });

  it("keeps Confirm disabled while the quantity is empty, with a hint", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3300);

    expect(confirmButton().disabled).toBe(true);
    expect(screen.getByText("Enter a quantity to continue.")).toBeTruthy();

    typeQuantity("0.5");
    expect(confirmButton().disabled).toBe(false);
    expect(screen.queryByText("Enter a quantity to continue.")).toBeNull();

    // clearing it again disables the button
    typeQuantity("");
    expect(confirmButton().disabled).toBe(true);
    expect(screen.getByText("Enter a quantity to continue.")).toBeTruthy();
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

describe("sell side UI (TR-9)", () => {
  const sellTab = () =>
    screen.getByRole("button", { name: "Sell" }) as HTMLButtonElement;

  it("disables the Sell tab with a hint when the coin is not owned", () => {
    render(<Dashboard />);
    // default coin is BTC — demo-1 only holds ETH
    expect(sellTab().disabled).toBe(true);
    expect(screen.getByText("You don't own any BTC yet.")).toBeTruthy();

    pickEth();
    expect(sellTab().disabled).toBe(false);
    expect(screen.queryByText("You don't own any ETH yet.")).toBeNull();
  });

  it("shows the holding, fee and proceeds; Max fills the held quantity", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3500);
    fireEvent.click(sellTab());

    expect(screen.getByText("Available: 2 ETH")).toBeTruthy();
    typeQuantity("1");
    expect(screen.getByText("fee (0.1%) 3.50")).toBeTruthy();
    expect(screen.getByText("Total: 3,496.50")).toBeTruthy();
    expect(screen.getByText("Est. realized P&L: +393.40")).toBeTruthy();
    expect(confirmButton().textContent).toContain("Confirm sell");

    fireEvent.click(screen.getByRole("button", { name: "Max" }));
    expect((screen.getByLabelText(/Quantity/i) as HTMLInputElement).value).toBe("2");
  });

  it("sells part of a position through the store, raises cash and shows the toast", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3500);
    fireEvent.click(sellTab());
    typeQuantity("1");

    fireEvent.click(confirmButton());

    const state = useTradingStore.getState();
    // 4,187.20 + (3,500 − 3.50) = 7,683.70
    expect(state.traders["demo-1"].cash).toBe(7683.7);
    expect(state.trades).toHaveLength(SEED_TRADES.length + 1);
    expect(state.trades.at(-1)).toMatchObject({
      traderId: "demo-1",
      symbol: "ETHUSDT",
      side: "SELL",
      quantity: 1,
      price: 3500,
      fee: 3.5,
      realizedPnL: 393.4,
    });
    expect((screen.getByLabelText(/Quantity/i) as HTMLInputElement).value).toBe("");
    expect(screen.getByText("Available: 1 ETH")).toBeTruthy();
    expect(useToastStore.getState().message).toBe("Sold 1 ETH @ 3,500.00");
  });

  it("sells everything with Max, hides the position and returns to Buy", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3500);
    fireEvent.click(sellTab());
    fireEvent.click(screen.getByRole("button", { name: "Max" }));

    fireEvent.click(confirmButton());

    // 4,187.20 + (7,000 − 7.00) = 11,180.20
    expect(useTradingStore.getState().traders["demo-1"].cash).toBe(11180.2);
    expect(useTradingStore.getState().trades.at(-1)).toMatchObject({
      side: "SELL",
      quantity: 2,
      realizedPnL: 786.8, // 6,993 − 2 × 3,103.10
    });
    expect(sellTab().disabled).toBe(true);
    expect(screen.getByText("You don't own any ETH yet.")).toBeTruthy();
    expect(confirmButton().textContent).toContain("Confirm buy");
    expect(useToastStore.getState().message).toBe("Sold 2 ETH @ 3,500.00");
  });

  it("keeps Confirm sell disabled until the price has loaded and a quantity is entered", () => {
    render(<Dashboard />);
    pickEth();
    fireEvent.click(sellTab());
    expect(confirmButton().disabled).toBe(true);

    setPrice("ETHUSDT", 3500);
    expect(confirmButton().disabled).toBe(true); // price loaded, but no quantity

    typeQuantity("1");
    expect(confirmButton().disabled).toBe(false);
  });

  it("rejects overselling inline without changing cash or trades", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3500);
    fireEvent.click(sellTab());
    typeQuantity("3");

    fireEvent.click(confirmButton());

    expect(screen.getByText("You can only sell up to 2 ETH.")).toBeTruthy();
    expect(useTradingStore.getState().traders["demo-1"].cash).toBe(4187.2);
    expect(useTradingStore.getState().trades).toHaveLength(SEED_TRADES.length);
  });
});

describe("feed guard UI (TR-11, TRADE-8)", () => {
  it("disables Confirm and shows a hint while the feed is down", () => {
    render(<Dashboard />);
    pickEth();
    setPrice("ETHUSDT", 3300);
    typeQuantity("0.5");
    expect(confirmButton().disabled).toBe(false);

    act(() => {
      useTradingStore.setState({ connectionStatus: "reconnecting" });
    });

    expect(confirmButton().disabled).toBe(true);
    expect(screen.getByText(/Trading is paused — the price feed is down\./)).toBeTruthy();

    act(() => {
      useTradingStore.setState({ connectionStatus: "live" });
    });
    expect(confirmButton().disabled).toBe(false);
  });
});

describe("watchlist panel (TR-13, WATCH-1/WATCH-2)", () => {
  it("shows a friendly message while nothing is watched", () => {
    render(<Dashboard />);
    openSideTab("Watchlist");

    expect(screen.getByText("No coins watched yet — use + Add.")).toBeTruthy();
  });

  it("adds a coin via + Add, hides it from the menu afterwards and removes it via its [x]", () => {
    render(<Dashboard />);
    openSideTab("Watchlist");

    // open the add menu and pick Ethereum
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    fireEvent.click(screen.getByRole("button", { name: /Ethereum/ }));

    expect(useTradingStore.getState().traders["demo-1"].watchlist).toEqual(["ETHUSDT"]);
    expect(screen.getByText("ETH")).toBeTruthy();

    // the add menu no longer offers ETH (no duplicates)
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    expect(screen.queryByRole("button", { name: /Ethereum/ })).toBeNull();

    // remove it via its [x]
    fireEvent.click(screen.getByRole("button", { name: "Remove ETH" }));
    expect(useTradingStore.getState().traders["demo-1"].watchlist).toEqual([]);
    expect(screen.getByText("No coins watched yet — use + Add.")).toBeTruthy();
  });

  it("clicking a row selects that coin", () => {
    useTradingStore.setState({
      traders: {
        ...SEED_TRADERS,
        "demo-1": { ...SEED_TRADERS["demo-1"], watchlist: ["ETHUSDT"] },
      },
    });
    render(<Dashboard />);
    openSideTab("Watchlist");

    fireEvent.click(screen.getByText("ETH").closest("button")!);
    expect(useTradingStore.getState().selectedSymbol).toBe("ETHUSDT");
  });
});

describe("alerts panel (TR-15, EMP-3)", () => {
  const createAlert = (target: string) => {
    fireEvent.click(screen.getByRole("button", { name: "+ Add alert" }));
    fireEvent.change(screen.getByLabelText(/Target price/i), {
      target: { value: target },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create alert" }));
  };

  it("shows EMP-3 and opens the form from its New alert button", () => {
    render(<Dashboard />);
    openSideTab("Alerts");

    expect(screen.getByText("No price alerts yet.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "New alert" }));

    // the form is open, the empty state is gone
    expect(screen.getByLabelText(/Target price/i)).toBeTruthy();
    expect(screen.queryByText("No price alerts yet.")).toBeNull();
  });

  it("creates an alert through the form and lists it", () => {
    render(<Dashboard />);
    openSideTab("Alerts");
    createAlert("70000");

    expect(useTradingStore.getState().alerts).toMatchObject([
      {
        traderId: "demo-1",
        symbol: "BTCUSDT",
        target: 70000,
        direction: "ABOVE",
      },
    ]);
    expect(screen.getByLabelText(/Pause BTC above 70,000/i)).toBeTruthy();
    // form closed and cleared
    expect(screen.queryByLabelText(/Target price/i)).toBeNull();
  });

  it("rejects a non-positive target inline without touching the store", () => {
    render(<Dashboard />);
    openSideTab("Alerts");
    createAlert("-5");

    expect(screen.getByText("Target must be a positive price.")).toBeTruthy();
    expect(useTradingStore.getState().alerts).toEqual([]);
  });

  it("pauses and resumes an alert from its row", () => {
    render(<Dashboard />);
    openSideTab("Alerts");
    createAlert("70000");

    fireEvent.click(screen.getByRole("button", { name: /Pause BTC above/i }));
    expect(useTradingStore.getState().alerts[0].enabled).toBe(false);
    expect(screen.getByRole("button", { name: /Resume BTC above/i })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Resume BTC above/i }));
    expect(useTradingStore.getState().alerts[0].enabled).toBe(true);
  });

  it("deletes an alert and falls back to EMP-3", () => {
    render(<Dashboard />);
    openSideTab("Alerts");
    createAlert("70000");

    fireEvent.click(screen.getByRole("button", { name: /Delete BTC above/i }));

    expect(useTradingStore.getState().alerts).toEqual([]);
    expect(screen.getByText("No price alerts yet.")).toBeTruthy();
  });
});

describe("leaderboard panel (TR-16, LB-1 to LB-5)", () => {
  const makeTrader = (
    id: string,
    nickname: string,
    cash: number,
    joinedAt: number,
  ): Trader => ({
    id,
    username: `${id}_secret`, // LB-5: must never reach the screen
    password: "pw",
    nickname,
    cash,
    resetCount: 0,
    joinedAt,
    isDemo: false,
    settings: { ...DEFAULT_SETTINGS },
    watchlist: [],
  });

  // a SELL-only history leaves no open position, so equity === cash
  const makeSell = (id: string): Trade => ({
    id: `s-${id}`,
    traderId: id,
    symbol: "ETHUSDT",
    side: "SELL",
    quantity: 1,
    price: 100,
    fee: 0.1,
    timestamp: "2026-12-25T00:00:00Z",
    realizedPnL: 1,
  });

  const makeBuy = (id: string): Trade => ({
    ...makeSell(id),
    id: `b-${id}`,
    side: "BUY",
    realizedPnL: null,
  });

  const board = () => within(screen.getByLabelText("Leaderboard"));

  it("shows the top 10 with all five columns and counts every trader (LB-1/LB-2)", () => {
    // 10 extra ranked traders, richer than any seed → they own the whole top 10
    const extras: Record<string, Trader> = {};
    const extraTrades: Trade[] = [];
    for (let i = 0; i < 10; i++) {
      const id = `rich-${i}`;
      extras[id] = makeTrader(id, `Rich ${i}`, 100000 - i * 100, i + 1);
      extraTrades.push(makeSell(id));
    }
    useTradingStore.setState({
      traders: { ...SEED_TRADERS, ...extras },
      trades: [...SEED_TRADES, ...extraTrades],
    });

    render(<Dashboard />);

    for (const name of ["Rank", "Nickname", "Return", "Win rate", "Resets"]) {
      expect(screen.getByRole("columnheader", { name })).toBeTruthy();
    }

    // 25 seeds + 10 extras — the counter includes the unranked (LB-2)
    expect(screen.getByText("35 traders joined")).toBeTruthy();

    // only ten rows render — the 7 ranked seeds are all pushed off the board
    const bodyRows = board().getAllByRole("row").slice(1); // drop the header
    expect(bodyRows).toHaveLength(10);
    expect(within(bodyRows[0]).getByText("Rich 0")).toBeTruthy();
    expect(within(bodyRows[0]).getByText("1")).toBeTruthy();
    expect(within(bodyRows[9]).getByText("Rich 9")).toBeTruthy();
    expect(within(bodyRows[9]).getByText("10")).toBeTruthy();
  });

  it("shows your own rank line even outside the top 10 (LB-3)", () => {
    // 11 traders all richer than "me" → my rank is 12th, off the board
    const traders: Record<string, Trader> = {};
    const trades: Trade[] = [];
    for (let i = 0; i < 11; i++) {
      const id = `other-${i}`;
      traders[id] = makeTrader(id, `Other ${i}`, 10100 + i * 100, i + 1);
      trades.push(makeSell(id));
    }
    traders["me"] = makeTrader("me", "Me", 10000, 99);
    trades.push(makeSell("me"));
    useTradingStore.setState({ traders, trades });
    useAuthStore.setState({ activeTraderId: "me" });

    render(<Dashboard />);

    // 0% return, rank 12 of 12 — no row on the board, but the line says it
    expect(screen.getByText("Your rank: #12 · Me · +0.00%")).toBeTruthy();
    expect(board().queryByText("Me")).toBeNull();
  });

  it("shows the rank line as well when you land inside the top 10", () => {
    useTradingStore.setState({
      traders: {
        best: makeTrader("best", "Best", 11000, 1),
        me: makeTrader("me", "Me", 10500, 2),
        worst: makeTrader("worst", "Worst", 9500, 3),
      },
      trades: [makeSell("best"), makeSell("me"), makeSell("worst")],
    });
    useAuthStore.setState({ activeTraderId: "me" });

    render(<Dashboard />);

    expect(screen.getByText("Your rank: #2 · Me · +5.00%")).toBeTruthy();
    expect(board().getByText("Me")).toBeTruthy(); // and the row itself
  });

  it("tells a fresh account to make its first trade (LB-4)", () => {
    useTradingStore.setState({
      traders: {
        alice: makeTrader("alice", "Alice", 10500, 1),
        fresh: makeTrader("fresh", "Fresh", 10000, 2), // no trades yet
      },
      trades: [makeSell("alice")],
    });
    useAuthStore.setState({ activeTraderId: "fresh" });

    render(<Dashboard />);

    expect(
      screen.getByText("Make your first trade to get ranked"),
    ).toBeTruthy();
    expect(screen.queryByText(/Your rank:/)).toBeNull();
  });

  it("never shows a username anywhere on the board (LB-5)", () => {
    render(<Dashboard />); // seed data: demo-1's username is "trader_a"

    for (const trader of Object.values(SEED_TRADERS)) {
      expect(screen.queryByText(trader.username)).toBeNull();
    }
    expect(screen.getByText("Trader A")).toBeTruthy(); // the nickname does show
  });

  it("shows a dash for the win rate of a trader with no sells", () => {
    useTradingStore.setState({
      traders: { hodler: makeTrader("hodler", "Hodler", 10500, 1) },
      trades: [makeBuy("hodler")], // buys only → nothing realized yet
    });
    useAuthStore.setState({ activeTraderId: "hodler" });

    render(<Dashboard />);

    expect(board().getByText("—")).toBeTruthy();
    expect(board().getByText("+5.00%")).toBeTruthy();
    expect(board().queryByText("100.0%")).toBeNull();
  });
});

describe("side panel tabs (dashboard layout)", () => {
  it("defaults to the Trade tab, so the watchlist and alerts are not rendered", () => {
    render(<Dashboard />);

    // Trade tab: the coin menu of the trade form is there, the watchlist
    // empty state and the alerts empty state are not
    expect(screen.getByRole("button", { name: "BTCUSDT" })).toBeTruthy();
    expect(
      screen.queryByText("No coins watched yet — use + Add."),
    ).toBeNull();
    expect(screen.queryByText("No price alerts yet.")).toBeNull();
  });

  it("switching to the Watchlist tab shows only the watchlist", () => {
    render(<Dashboard />);

    fireEvent.click(screen.getByRole("button", { name: "Watchlist" }));

    expect(screen.getByText("No coins watched yet — use + Add.")).toBeTruthy();
    // the trade tab's coin menu is gone
    expect(
      screen.queryByRole("button", { name: "BTCUSDT" }),
    ).toBeNull();
  });

  it("switching to the Alerts tab shows only the alerts", () => {
    render(<Dashboard />);

    fireEvent.click(screen.getByRole("button", { name: "Alerts" }));

    expect(screen.getByText("No price alerts yet.")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "BTCUSDT" }),
    ).toBeNull();
  });
});

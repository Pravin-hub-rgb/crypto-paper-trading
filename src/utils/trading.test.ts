import { describe, expect, it } from "vitest";
import {
  buildLeaderboard,
  buyCost,
  feeFor,
  filterTrades,
  getPositions,
  holdingsValueFor,
  positionAverageEntry,
  realizedPnL,
  returnPctFor,
  round2,
  sellProceeds,
  weightedAverageEntry,
  winRateFor,
  type TradeFilter,
} from "./trading";
import { DEFAULT_SETTINGS, type Trade, type Trader } from "../types/trading";

const trade = (
  id: string,
  side: "BUY" | "SELL",
  quantity: number,
  price: number,
  realizedPnLValue: number | null = null,
): Trade => ({
  id,
  traderId: "t1",
  symbol: "ETHUSDT",
  side,
  quantity,
  price,
  fee: feeFor(quantity * price),
  timestamp: "2026-12-25T00:00:00Z",
  realizedPnL: realizedPnLValue,
});

describe("money functions (doc 02 section 5/6 worked example)", () => {
  it("matches the worked example: buy 2 ETH @ 3000, buy 1 ETH @ 3300, sell 1 ETH @ 3500", () => {
    const buy1 = { quantity: 2, price: 3000 };
    const buy2 = { quantity: 1, price: 3300 };
    const avgEntry = weightedAverageEntry([buy1, buy2]);
    expect(avgEntry).toBeCloseTo(3103.1, 1);

    const proceeds = sellProceeds(1, 3500);
    expect(proceeds).toBeCloseTo(3496.5, 1);

    const pnl = realizedPnL(1, 3500, avgEntry);
    expect(pnl).toBeCloseTo(393.4, 1);

    // cash after the three orders: 10000 - buy1 - buy2 + proceeds
    const cash = 10000 - buyCost(2, 3000) - buyCost(1, 3300) + proceeds;
    expect(cash).toBeCloseTo(4187.2, 1);

    // equity at ETH 3,600 with 2 open ETH
    const equity = cash + 2 * 3600;
    expect(equity).toBeCloseTo(11387.2, 1);
    expect((equity - 10000) / 10000).toBeCloseTo(0.1387, 4);
  });

  it("computes fees at 0.1%", () => {
    expect(feeFor(6000)).toBe(6);
    expect(feeFor(3300)).toBeCloseTo(3.3, 10);
    expect(feeFor(3500)).toBeCloseTo(3.5, 10);
    expect(buyCost(2, 3000)).toBe(6006);
    expect(sellProceeds(1, 3500)).toBeCloseTo(3496.5, 1);
  });
});

describe("positionAverageEntry (TR-9)", () => {
  it("matches the worked example: sells leave the average entry unchanged", () => {
    const trades = [
      trade("1", "BUY", 2, 3000),
      trade("2", "BUY", 1, 3300),
      trade("3", "SELL", 1, 3500, 393.4),
    ];

    expect(round2(positionAverageEntry(trades))).toBe(3103.1);
    expect(getPositions(trades)).toEqual([{ symbol: "ETHUSDT", quantity: 2 }]);
  });

  it("blends a re-buy after a partial sell off the remaining average", () => {
    const trades = [
      trade("1", "BUY", 2, 3000), // cost 6,006
      trade("2", "BUY", 1, 3300), // cost 3,303.30 → avg 3,103.10
      trade("3", "SELL", 1, 3500, 393.4), // 1 ETH left, avg still 3,103.10
      trade("4", "BUY", 1, 4000), // cost 4,004 → 3 ETH held
    ];

    // (2 × 3,103.10 + 4,004) / 3 = 3,403.40
    expect(round2(positionAverageEntry(trades))).toBe(3403.4);
    expect(getPositions(trades)).toEqual([{ symbol: "ETHUSDT", quantity: 3 }]);
  });

  it("forgets the average after a full exit; a later re-buy starts fresh", () => {
    const closed = [trade("1", "BUY", 1, 3000), trade("2", "SELL", 1, 3500, 393.4)];
    expect(positionAverageEntry(closed)).toBe(0);
    expect(getPositions(closed)).toEqual([]);

    const reopened = [...closed, trade("3", "BUY", 2, 4000)]; // cost 8,008
    expect(positionAverageEntry(reopened)).toBeCloseTo(4004, 6);
    expect(getPositions(reopened)).toEqual([{ symbol: "ETHUSDT", quantity: 2 }]);
  });

  it("rounds off float dust so a fully sold position reaches zero", () => {
    const trades = [
      trade("1", "BUY", 0.1, 3000),
      trade("2", "BUY", 0.2, 3000),
      trade("3", "SELL", 0.3, 3500, 0),
    ];

    // in raw floats 0.1 + 0.2 − 0.3 = 5.55e-17, which must not leave a ghost row
    expect(getPositions(trades)).toEqual([]);
    expect(positionAverageEntry(trades)).toBe(0);
  });
});

describe("filterTrades (TR-12, HIST-2)", () => {
  const t = (overrides: Partial<Trade> & { id: string }): Trade => ({
    traderId: "t1",
    symbol: "ETHUSDT",
    side: "BUY",
    quantity: 1,
    price: 100,
    fee: 0.1,
    timestamp: "2026-12-05T10:00:00Z",
    realizedPnL: null,
    ...overrides,
  });

  const trades: Trade[] = [
    t({ id: "b1", timestamp: "2026-12-01T10:00:00Z" }),
    t({ id: "b2", symbol: "BTCUSDT", price: 60000, timestamp: "2026-12-05T10:00:00Z" }),
    t({ id: "s1", side: "SELL", timestamp: "2026-12-10T12:00:00Z", realizedPnL: 393.4 }),
    t({ id: "s2", side: "SELL", timestamp: "2026-12-15T08:00:00Z", realizedPnL: -120.5 }),
    t({ id: "s3", side: "SELL", symbol: "BTCUSDT", price: 64000, timestamp: "2026-12-20T09:00:00Z", realizedPnL: 0 }),
  ];

  const ids = (filter: TradeFilter) => filterTrades(trades, filter).map((x) => x.id);

  it("returns everything for an empty filter, without touching the input", () => {
    expect(ids({})).toEqual(["b1", "b2", "s1", "s2", "s3"]);
    expect(filterTrades(trades, {})).not.toBe(trades);
    expect(trades.map((x) => x.id)).toEqual(["b1", "b2", "s1", "s2", "s3"]);
  });

  it("filters by coin", () => {
    expect(ids({ symbol: "BTCUSDT" })).toEqual(["b2", "s3"]);
  });

  it("filters by side", () => {
    expect(ids({ side: "SELL" })).toEqual(["s1", "s2", "s3"]);
    expect(ids({ side: "BUY" })).toEqual(["b1", "b2"]);
  });

  it("filters by date range, both ends inclusive", () => {
    expect(ids({ from: "2026-12-05", to: "2026-12-10" })).toEqual(["b2", "s1"]);
    expect(ids({ from: "2026-12-11" })).toEqual(["s2", "s3"]);
    expect(ids({ to: "2026-12-01" })).toEqual(["b1"]);
  });

  it("filters profit and loss on sells only", () => {
    // buys have no realized P&L, and a break-even sell (0) is neither
    expect(ids({ result: "profit" })).toEqual(["s1"]);
    expect(ids({ result: "loss" })).toEqual(["s2"]);
  });

  it("combines filters with AND (the ticket's combined-filters test)", () => {
    expect(
      ids({
        symbol: "ETHUSDT",
        side: "SELL",
        from: "2026-12-01",
        to: "2026-12-31",
        result: "profit",
      }),
    ).toEqual(["s1"]);

    // BTC + SELL + a range that only contains a BTC buy → nothing
    expect(ids({ symbol: "BTCUSDT", side: "SELL", to: "2026-12-10" })).toEqual([]);
  });
});

describe("extracted portfolio math (TR-16, reused from TR-6)", () => {
  it("holdingsValueFor prices open positions and ignores unpriced coins", () => {
    const trades = [trade("b1", "BUY", 2, 3000)]; // 2 ETH open

    expect(holdingsValueFor(trades, { ETHUSDT: 3300 })).toBe(6600);
    expect(holdingsValueFor(trades, {})).toBe(0); // price not loaded yet
    expect(holdingsValueFor(trades, { ETHUSDT: null })).toBe(0);
  });

  it("returnPctFor measures equity against the $10,000 start", () => {
    expect(returnPctFor(11000)).toBeCloseTo(10);
    expect(returnPctFor(9500)).toBeCloseTo(-5);
    expect(returnPctFor(10000)).toBe(0);
  });

  it("winRateFor is null with no sells and counts wins over sells", () => {
    expect(winRateFor([trade("b1", "BUY", 1, 3000)])).toBeNull();

    // 1 win, 1 loss, 1 break-even → 1 of 3 (a 0 counts as neither)
    expect(
      winRateFor([
        trade("s1", "SELL", 1, 3500, 10),
        trade("s2", "SELL", 1, 2900, -5),
        trade("s3", "SELL", 1, 3000, 0),
      ]),
    ).toBeCloseTo(100 / 3, 5);
  });
});

describe("buildLeaderboard (TR-16, LB-1/LB-2/LB-5)", () => {
  const mkTrader = (
    id: string,
    nickname: string,
    cash: number,
    joinedAt: number,
  ): Trader => ({
    id,
    username: `${id}_name`, // private — must never reach a row (LB-5)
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
  const lbTrade = (traderId: string, overrides: Partial<Trade> = {}): Trade => ({
    id: `lb-${traderId}`,
    traderId,
    symbol: "ETHUSDT",
    side: "SELL",
    quantity: 1,
    price: 100,
    fee: 0.1,
    timestamp: "2026-12-25T00:00:00Z",
    realizedPnL: 1,
    ...overrides,
  });

  it("ranks by return %, best first, with sequential ranks", () => {
    const traders = {
      alice: mkTrader("alice", "Alice", 10500, 3), // +5%
      bob: mkTrader("bob", "Bob", 11000, 1), // +10%
      carol: mkTrader("carol", "Carol", 9500, 2), // −5%
    };
    const trades = [lbTrade("alice"), lbTrade("bob"), lbTrade("carol")];

    const { rows, total } = buildLeaderboard(traders, trades, {});

    expect(rows.map((row) => row.nickname)).toEqual(["Bob", "Alice", "Carol"]);
    expect(rows.map((row) => row.rank)).toEqual([1, 2, 3]);
    expect(rows[0].returnPct).toBeCloseTo(10);
    expect(rows[1].returnPct).toBeCloseTo(5);
    expect(rows[2].returnPct).toBeCloseTo(-5);
    expect(total).toBe(3);
  });

  it("breaks an exact tie by earlier join date", () => {
    const traders = {
      late: mkTrader("late", "Late", 10000, 100), // 0%
      early: mkTrader("early", "Early", 10000, 50), // 0%, joined first
    };
    const trades = [lbTrade("late"), lbTrade("early")];

    const { rows } = buildLeaderboard(traders, trades, {});

    expect(rows.map((row) => row.nickname)).toEqual(["Early", "Late"]);
    expect(rows.map((row) => row.rank)).toEqual([1, 2]);
  });

  it("leaves traders with no trades unranked but still counts them (LB-2)", () => {
    const traders = {
      alice: mkTrader("alice", "Alice", 10500, 1),
      dave: mkTrader("dave", "Dave", 10000, 2), // never traded
    };

    const { rows, total } = buildLeaderboard(traders, [lbTrade("alice")], {});

    expect(rows.map((row) => row.nickname)).toEqual(["Alice"]);
    expect(total).toBe(2);
  });

  it("carries the win rate: null with no sells, else wins over sells", () => {
    const traders = {
      hodler: mkTrader("hodler", "Hodler", 10000, 1),
      split: mkTrader("split", "Split", 10000, 2),
    };
    const trades = [
      lbTrade("hodler", { side: "BUY", realizedPnL: null }), // buys only
      lbTrade("split", { id: "s1", realizedPnL: 10 }),
      lbTrade("split", { id: "s2", realizedPnL: -5 }),
      lbTrade("split", { id: "s3", realizedPnL: 0 }),
    ];

    const { rows } = buildLeaderboard(traders, trades, {});

    expect(rows.find((row) => row.nickname === "Hodler")?.winRate).toBeNull();
    expect(rows.find((row) => row.nickname === "Split")?.winRate).toBeCloseTo(
      100 / 3,
      5,
    );
  });

  it("re-ranks as prices move — the whole point of the board", () => {
    const traders = {
      ann: mkTrader("ann", "Ann", 9000, 1), // holds 10 BTC
      bob: mkTrader("bob", "Bob", 10400, 2), // holds 1 BTC
    };
    const trades = [
      lbTrade("ann", {
        side: "BUY",
        symbol: "BTCUSDT",
        quantity: 10,
        realizedPnL: null,
      }),
      lbTrade("bob", {
        side: "BUY",
        symbol: "BTCUSDT",
        quantity: 1,
        realizedPnL: null,
      }),
    ];

    // BTC at 100: Ann 10,000 (0%) vs Bob 10,500 (+5%) → Bob first
    const cheap = buildLeaderboard(traders, trades, {
      BTCUSDT: { price: 100 },
    });
    expect(cheap.rows.map((row) => row.nickname)).toEqual(["Bob", "Ann"]);

    // BTC at 200: Ann 11,000 (+10%) vs Bob 10,600 (+6%) → Ann first
    const rich = buildLeaderboard(traders, trades, {
      BTCUSDT: { price: 200 },
    });
    expect(rich.rows.map((row) => row.nickname)).toEqual(["Ann", "Bob"]);
  });

  it("carries nicknames only — never usernames (LB-5)", () => {
    const traders = { alice: mkTrader("alice", "Alice", 10500, 1) };

    const { rows } = buildLeaderboard(traders, [lbTrade("alice")], {});

    expect(Object.keys(rows[0])).not.toContain("username");
    expect(rows[0].nickname).toBe("Alice");
  });
});

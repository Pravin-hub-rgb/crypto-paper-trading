import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { migratePersisted, useTradingStore } from "./useTradingStore";
import { useAuthStore } from "./useAuthStore";
import { SEED_TRADERS } from "../data/seedTraders";
import { SEED_TRADES } from "../data/seedTrades";
import {
  getPositions,
  positionAverageEntry,
  round2,
  weightedAverageEntry,
} from "../utils/trading";
import { DEFAULT_SETTINGS, type Symbol } from "../types/trading";

const STORAGE_KEY = "trading-store";

const getState = () => useTradingStore.getState();

beforeEach(() => {
  useTradingStore.setState({
    traders: SEED_TRADERS,
    trades: SEED_TRADES,
    alerts: [],
    prices: {},
    connectionStatus: "live",
    feedUpdating: false,
  });
  useAuthStore.setState({ activeTraderId: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("selectTraderById", () => {
  it("returns the seeded trader for a known id", () => {
    const trader = getState().selectTraderById("demo-1");

    expect(trader).toMatchObject({
      id: "demo-1",
      username: "trader_a",
      nickname: "Trader A",
      cash: 4187.2,
      isDemo: true,
    });
  });

  it("returns a trader from the end of the seed list, not just the first", () => {
    const trader = getState().selectTraderById("demo-25");

    expect(trader?.nickname).toBe("SwingSara");
    expect(trader?.cash).toBe(10000);
  });

  it("returns undefined for an unknown id without throwing", () => {
    expect(getState().selectTraderById("does-not-exist")).toBeUndefined();
    expect(getState().selectTraderById("")).toBeUndefined();
  });

  it("finds a trader added at runtime by its generated id", () => {
    getState().addTrader();

    const added = Object.values(getState().traders).find((t) =>
      t.username.startsWith("test-"),
    );
    expect(added).toBeDefined();

    const found = getState().selectTraderById(added!.id);
    expect(found).toMatchObject({ id: added!.id, cash: 10000, isDemo: false });
  });
});

describe("seeded traders", () => {
  it("seeds 25 demo traders whose cash is derived from their trades", () => {
    const traders = Object.values(getState().traders);

    expect(traders).toHaveLength(25);
    for (const trader of traders) {
      expect(trader.isDemo).toBe(true);
      expect(trader.cash).toBeGreaterThan(0);
      expect(trader.settings).toEqual(DEFAULT_SETTINGS);
    }

    // worked-example anchor (doc 02, section 6)
    expect(getState().selectTraderById("demo-1")?.cash).toBe(4187.2);

    // traders with orders no longer sit at the flat starting balance…
    expect(getState().selectTraderById("demo-2")?.cash).not.toBe(10000);
    expect(getState().selectTraderById("demo-3")?.cash).not.toBe(10000);
    expect(getState().selectTraderById("demo-8")?.cash).toBeGreaterThan(10000);

    // …while traders without orders keep it (seedCash.test proves the rest)
    expect(getState().selectTraderById("demo-6")?.cash).toBe(10000);
    expect(getState().selectTraderById("demo-25")?.cash).toBe(10000);
  });

  it("keys the traders object by id", () => {
    const traders = getState().traders;

    for (const [key, trader] of Object.entries(traders)) {
      expect(key).toBe(trader.id);
    }
  });

  it("gives every seed trader a unique username", () => {
    const usernames = Object.values(getState().traders).map((t) => t.username);

    expect(new Set(usernames).size).toBe(usernames.length);
  });
});

describe("addTrader", () => {
  it("adds exactly one trader", () => {
    const before = Object.keys(getState().traders).length;

    getState().addTrader();

    expect(Object.keys(getState().traders)).toHaveLength(before + 1);
  });
});

describe("selectTraderByNickname", () => {
  it("finds a seed trader by nickname, case-insensitively", () => {
    const trader = getState().selectTraderByNickname("  TRADER A ");

    expect(trader).toMatchObject({ id: "demo-1", nickname: "Trader A" });
  });

  it("returns undefined for an unknown nickname", () => {
    expect(getState().selectTraderByNickname("NoSuchNick")).toBeUndefined();
  });
});

describe("registerTrader", () => {
  it("rejects a taken username (case-insensitive)", () => {
    const res = getState().registerTrader({
      username: "TRADER_A",
      password: "x",
      nickname: "NewNick",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.field).toBe("username");
      expect(res.error).toMatch(/already taken/);
    }
    expect(Object.keys(getState().traders)).toHaveLength(25);
  });

  it("rejects a taken nickname (case-insensitive)", () => {
    const res = getState().registerTrader({
      username: "new_user",
      password: "x",
      nickname: "  trader a ",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.field).toBe("nickname");
      expect(res.error).toMatch(/already taken/);
    }
    expect(Object.keys(getState().traders)).toHaveLength(25);
  });

  it("creates a trader on success", () => {
    const res = getState().registerTrader({
      username: "new_user",
      password: "pw",
      nickname: "NewTrader",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(getState().selectTraderById(res.trader.id)).toMatchObject({
        id: res.trader.id,
        username: "new_user",
        password: "pw",
        nickname: "NewTrader",
        cash: 10000,
        isDemo: false,
        settings: { ...DEFAULT_SETTINGS },
      });
      // and starts with no trades of their own
      expect(
        getState().trades.some((trade) => trade.traderId === res.trader.id),
      ).toBe(false);
    }
  });
});

describe("dismissWelcome (EMP-4)", () => {
  it("marks the welcome note dismissed for that trader only", () => {
    getState().dismissWelcome("demo-1");

    expect(getState().traders["demo-1"].settings.welcomeDismissed).toBe(true);
    expect(getState().traders["demo-2"].settings.welcomeDismissed).toBe(false);
  });

  it("persists the flag with the trader", () => {
    getState().dismissWelcome("demo-2");

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.state.traders["demo-2"].settings.welcomeDismissed).toBe(true);
  });

  it("ignores an unknown trader id", () => {
    getState().dismissWelcome("does-not-exist");

    expect(Object.keys(getState().traders)).toHaveLength(25);
  });
});

describe("updateSettings (TR-17, SET-1/2/3)", () => {
  it("patches the chosen fields and leaves the rest alone", () => {
    getState().dismissWelcome("demo-1");
    getState().updateSettings("demo-1", { theme: "light", alertSound: false });

    expect(getState().traders["demo-1"].settings).toEqual({
      welcomeDismissed: true, // untouched by the patch
      theme: "light",
      defaultSymbol: "BTCUSDT",
      alertSound: false,
    });
  });

  it("sets the default coin without touching the theme", () => {
    getState().updateSettings("demo-1", { defaultSymbol: "SOLUSDT" });

    expect(getState().traders["demo-1"].settings.defaultSymbol).toBe(
      "SOLUSDT",
    );
    expect(getState().traders["demo-1"].settings.theme).toBe("dark");
  });

  it("ignores an unknown trader id", () => {
    getState().updateSettings("does-not-exist", { theme: "light" });

    expect(Object.keys(getState().traders)).toHaveLength(25);
  });
});

describe("changeNickname (TR-17, AUTH-6/SET-4)", () => {
  it("trims, changes and persists the nickname", () => {
    const result = getState().changeNickname("demo-1", "  New_Name  ");

    expect(result.ok).toBe(true);
    expect(getState().traders["demo-1"].nickname).toBe("New_Name");

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.state.traders["demo-1"].nickname).toBe("New_Name");
  });

  it("rejects a nickname another trader owns, case-insensitively", () => {
    // demo-4 owns "CryptoRaj"
    const result = getState().changeNickname("demo-1", "cryptoraj");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("Nickname is already taken.");
    expect(getState().traders["demo-1"].nickname).toBe("Trader A");
  });

  it("rejects a nickname outside the NFR-4 pattern (spaces, symbols, too short)", () => {
    expect(
      getState().changeNickname("demo-1", "has space").ok,
    ).toBe(false);
    expect(
      getState().changeNickname("demo-1", "no!").ok,
    ).toBe(false);
    expect(
      getState().changeNickname("demo-1", "ab").ok,
    ).toBe(false);
    expect(getState().traders["demo-1"].nickname).toBe("Trader A");
  });

  it("allows keeping your own current nickname (done-when)", () => {
    const result = getState().changeNickname("demo-1", "Trader A");

    expect(result.ok).toBe(true);
    expect(getState().traders["demo-1"].nickname).toBe("Trader A");
  });

  it("rejects an empty or whitespace-only nickname", () => {
    expect(getState().changeNickname("demo-1", "   ").ok).toBe(false);
    expect(getState().traders["demo-1"].nickname).toBe("Trader A");
  });

  it("rejects an unknown trader id", () => {
    const result = getState().changeNickname("does-not-exist", "Nobody");

    expect(result.ok).toBe(false);
  });
});

/** A user account (never re-seeded) with trades, an alert and custom settings. */
const seedUserAccount = () => {
  useTradingStore.setState({
    traders: {
      ...SEED_TRADERS,
      "user-1": {
        id: "user-1",
        username: "me",
        password: "pw",
        nickname: "Me",
        cash: 7500,
        resetCount: 2,
        joinedAt: 1,
        isDemo: false,
        settings: {
          ...DEFAULT_SETTINGS,
          theme: "light",
          alertSound: false,
        },
        watchlist: ["ETHUSDT"],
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
      {
        id: "u2",
        traderId: "user-1",
        symbol: "ETHUSDT",
        side: "SELL",
        quantity: 1,
        price: 3500,
        fee: 3.5,
        timestamp: "2026-12-02T00:00:00Z",
        realizedPnL: 497,
      },
    ],
    alerts: [
      {
        id: "a1",
        traderId: "user-1",
        symbol: "BTCUSDT",
        target: 70000,
        direction: "ABOVE",
        enabled: true,
      },
    ],
  });
};

describe("resetAccount (TR-18, SET-5)", () => {
  it("resets cash to 10,000, clears trades and bumps the reset count", () => {
    seedUserAccount();
    const tradesBefore = getState().trades.length;

    getState().resetAccount("user-1");

    const me = getState().traders["user-1"];
    expect(me.cash).toBe(10000);
    expect(me.resetCount).toBe(3); // 2 + 1
    // both of my trades gone, everyone else's untouched (2 seed trades left)
    expect(getState().trades.filter((t) => t.traderId === "user-1")).toEqual(
      [],
    );
    expect(getState().trades.length).toBe(tradesBefore - 2);
    expect(
      getState().trades.filter((t) => t.traderId === "demo-1").length,
    ).toBeGreaterThan(0);
  });

  it("keeps alerts, settings and the watchlist (SET-5)", () => {
    seedUserAccount();
    const settingsBefore = getState().traders["user-1"].settings;

    getState().resetAccount("user-1");

    expect(getState().traders["user-1"].settings).toEqual(settingsBefore);
    expect(getState().traders["user-1"].watchlist).toEqual(["ETHUSDT"]);
    expect(getState().alerts).toHaveLength(1);
    expect(getState().alerts[0].enabled).toBe(true);
  });

  it("ignores demo accounts — their data is re-seeded on reload", () => {
    const demo = { ...getState().traders["demo-1"] };
    const tradeCount = getState().trades.length;

    getState().resetAccount("demo-1");

    expect(getState().traders["demo-1"]).toEqual(demo);
    expect(getState().trades).toHaveLength(tradeCount);
  });

  it("ignores an unknown trader id", () => {
    const count = Object.keys(getState().traders).length;

    getState().resetAccount("does-not-exist");

    expect(Object.keys(getState().traders)).toHaveLength(count);
  });
});

describe("clearAllData (TR-18, SET-6)", () => {
  it("removes both storage keys — even though persist rewrites on every set", () => {
    localStorage.setItem("trading-store", '{"state":{}}');
    localStorage.setItem("trading-dashboard-auth", '{"state":{}}');

    getState().clearAllData();

    // the ordering inside the action matters: set first, remove after
    expect(localStorage.getItem("trading-store")).toBeNull();
    expect(localStorage.getItem("trading-dashboard-auth")).toBeNull();
  });

  it("logs the user out", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });

    getState().clearAllData();

    expect(useAuthStore.getState().activeTraderId).toBeNull();
  });

  it("reseeds the session so it behaves like a fresh install", () => {
    seedUserAccount();
    useAuthStore.setState({ activeTraderId: "user-1" });

    getState().clearAllData();

    expect(Object.keys(getState().traders)).toHaveLength(25);
    expect(getState().trades).toEqual(SEED_TRADES);
    expect(getState().alerts).toEqual([]);
    expect(getState().traders["demo-1"].cash).toBe(4187.2); // seed cash
  });
});

describe("persistence (partialize)", () => {
  it("persists traders, trades and alerts — never live prices", () => {
    useTradingStore.setState({
      prices: { BTCUSDT: { price: 67234.51, changePct24h: 1.87 } },
    });

    const partial = useTradingStore.persist.getOptions().partialize?.(
      useTradingStore.getState(),
    );

    expect(partial).toBeDefined();
    expect(Object.keys(partial!)).toEqual(["traders", "trades", "alerts"]);
    expect(partial).not.toHaveProperty("prices");
    expect(partial).not.toHaveProperty("connection");
  });

  it("writes trades to localStorage so they survive a refresh", () => {
    const newTrade = {
      id: "t-99",
      traderId: "demo-2",
      symbol: "BTCUSDT" as const,
      side: "BUY" as const,
      quantity: 0.5,
      price: 60000,
      fee: 30,
      timestamp: "2026-12-25T00:00:00Z",
      realizedPnL: null,
    };
    useTradingStore.setState((state) => ({ trades: [...state.trades, newTrade] }));

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.version).toBe(9);
    expect(stored.state.trades).toHaveLength(SEED_TRADES.length + 1);
    expect(stored.state.trades).toContainEqual(newTrade);
    // live prices still never written
    expect(stored.state).not.toHaveProperty("prices");
  });
});

describe("migratePersisted (old persisted data → v9)", () => {
  it("fills in trades when the old payload only had traders", () => {
    const oldPayload = { traders: SEED_TRADERS };

    const result = migratePersisted(oldPayload);

    expect(result.trades).toEqual(SEED_TRADES);
    expect(result.traders).toEqual(SEED_TRADERS);
  });

  it("re-syncs demo traders so their cash matches the seed trades", () => {
    const stale = {
      traders: { ...SEED_TRADERS, "demo-1": { ...SEED_TRADERS["demo-1"], cash: 10000 } },
    };

    const result = migratePersisted(stale);

    expect(result.traders["demo-1"].cash).toBe(4187.2);
  });

  it("keeps user-created traders, adding the new settings and resetCount fields", () => {
    const mine = {
      id: "user-1",
      username: "me",
      password: "pw",
      nickname: "Me",
      cash: 7500,
      joinedAt: 1,
      isDemo: false,
    };
    const oldPayload = { traders: { ...SEED_TRADERS, "user-1": mine } };

    const result = migratePersisted(oldPayload);

    expect(result.traders["user-1"]).toEqual({
      ...mine,
      settings: DEFAULT_SETTINGS, // v9: theme/default coin/sound defaults
      watchlist: [],
      resetCount: 0,
    });
    expect(result.trades).toEqual(SEED_TRADES);
  });

  it("keeps a welcome note that was already dismissed", () => {
    const result = migratePersisted({
      traders: {
        ...SEED_TRADERS,
        "demo-1": {
          ...SEED_TRADERS["demo-1"],
          settings: { welcomeDismissed: true },
        },
      },
    });

    expect(result.traders["demo-1"].settings.welcomeDismissed).toBe(true);
  });

  it("keeps saved theme, default coin and sound choices through the rehydrate (v9)", () => {
    const result = migratePersisted({
      traders: {
        ...SEED_TRADERS,
        "demo-1": {
          ...SEED_TRADERS["demo-1"],
          // a user who already customized their settings on a v8 payload
          settings: {
            welcomeDismissed: true,
            theme: "light",
            defaultSymbol: "SOLUSDT",
            alertSound: false,
          },
        },
      },
    });

    expect(result.traders["demo-1"].settings).toEqual({
      welcomeDismissed: true,
      theme: "light",
      defaultSymbol: "SOLUSDT",
      alertSound: false,
    });
    // and a seed nobody touched gets the defaults, dark first
    expect(result.traders["demo-2"].settings).toEqual(DEFAULT_SETTINGS);
  });

  it("handles a missing payload (fresh install)", () => {
    const result = migratePersisted(undefined);

    expect(result.traders).toEqual(SEED_TRADERS);
    expect(result.trades).toEqual(SEED_TRADES);
  });

  it("replaces stale seed trades with the current seed list", () => {
    // an entry from an older version of the seeds that no longer exists
    const staleOnly = { ...SEED_TRADES[0], id: "t-99", traderId: "demo-9" };
    const result = migratePersisted({
      traders: SEED_TRADERS,
      trades: [staleOnly, ...SEED_TRADES.slice(0, 3)],
    });

    expect(result.trades).toHaveLength(SEED_TRADES.length);
    expect(result.trades.some((trade) => trade.id === "t-99")).toBe(false);
    expect(result.trades).toEqual(SEED_TRADES);
  });

  it("keeps the user's own trades when refreshing seeds", () => {
    const myTrade = {
      id: "7f3a9c1e-0000-4000-8000-000000000001",
      traderId: "demo-6",
      symbol: "XRPUSDT" as const,
      side: "BUY" as const,
      quantity: 100,
      price: 0.5,
      fee: 0.05,
      timestamp: "2026-12-25T00:00:00Z",
      realizedPnL: null,
    };

    const result = migratePersisted({
      traders: SEED_TRADERS,
      trades: [...SEED_TRADES.slice(0, 3), myTrade],
    });

    expect(result.trades).toHaveLength(SEED_TRADES.length + 1);
    expect(result.trades).toContainEqual(myTrade);
    expect(result.trades).toContainEqual(SEED_TRADES[SEED_TRADES.length - 1]);
  });
});

describe("buy (TR-8)", () => {
  const setEthPrice = (price: number) =>
    getState().updatePrice("ETHUSDT", price, 0);

  it("rejects when nobody is logged in, leaving cash and trades unchanged", () => {
    setEthPrice(3300);
    const cash = getState().traders["demo-1"].cash;
    const count = getState().trades.length;

    const result = getState().buy("ETHUSDT", 0.5);

    expect(result.ok).toBe(false);
    expect(getState().traders["demo-1"].cash).toBe(cash);
    expect(getState().trades).toHaveLength(count);
  });

  it("rejects while the price has not loaded, leaving cash and trades unchanged", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    const cash = getState().traders["demo-1"].cash;
    const count = getState().trades.length;

    const result = getState().buy("ETHUSDT", 0.5);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/price/i);
    expect(getState().traders["demo-1"].cash).toBe(cash);
    expect(getState().trades).toHaveLength(count);
  });

  it("rejects every invalid input without touching cash or trades", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    setEthPrice(3300);
    getState().updatePrice("BTCUSDT", 60000, 0);
    const cash = getState().traders["demo-1"].cash;
    const count = getState().trades.length;

    const cases: [Symbol, number][] = [
      ["ETHUSDT", 0], // not positive
      ["ETHUSDT", -1], // negative
      ["ETHUSDT", Number.NaN], // not finite
      ["ETHUSDT", Number.POSITIVE_INFINITY], // not finite
      ["ETHUSDT", 0.0000001], // 7 decimals
      ["BTCUSDT", 0.00001], // $0.60 — under the $1 minimum
      ["BTCUSDT", 1], // $60,000 — more cash than demo-1 has
    ];

    for (const [symbol, quantity] of cases) {
      expect(getState().buy(symbol, quantity).ok).toBe(false);
    }

    expect(getState().traders["demo-1"].cash).toBe(cash);
    expect(getState().trades).toHaveLength(count);
  });

  it("deducts order + 0.1% fee and appends a BUY trade at the latest price", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    setEthPrice(3300);

    const result = getState().buy("ETHUSDT", 0.5);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.trade).toMatchObject({
        traderId: "demo-1",
        symbol: "ETHUSDT",
        side: "BUY",
        quantity: 0.5,
        price: 3300,
        fee: 1.65, // 0.1% of 1650
        realizedPnL: null,
      });
      expect(result.trade.timestamp).toBeTypeOf("string");
      // real trade id — migrate only replaces seed ids (t-\d+)
      expect(result.trade.id).not.toMatch(/^t-\d+$/);
      expect(getState().trades.at(-1)).toEqual(result.trade);
    }
    // 4187.20 − (1650 + 1.65) = 2535.55
    expect(getState().traders["demo-1"].cash).toBe(2535.55);
    expect(getState().trades).toHaveLength(SEED_TRADES.length + 1);
  });

  it("blends the average entry: 2 ETH @3,000 + 1 @3,300 = 3,103.10", () => {
    const registered = getState().registerTrader({
      username: "fresh_buyer",
      password: "secret",
      nickname: "FreshBuyer",
    });
    expect(registered.ok).toBe(true);
    if (!registered.ok) return;
    const traderId = registered.trader.id;
    useAuthStore.setState({ activeTraderId: traderId });

    setEthPrice(3000);
    expect(getState().buy("ETHUSDT", 2).ok).toBe(true); // 6000 + 6 fee
    setEthPrice(3300);
    expect(getState().buy("ETHUSDT", 1).ok).toBe(true); // 3300 + 3.30 fee

    const buys = getState()
      .trades.filter((t) => t.traderId === traderId && t.side === "BUY")
      .map((t) => ({ quantity: t.quantity, price: t.price }));

    expect(buys).toEqual([
      { quantity: 2, price: 3000 },
      { quantity: 1, price: 3300 },
    ]);
    expect(round2(weightedAverageEntry(buys))).toBe(3103.1);
    // 10,000 − 6,006 − 3,303.30 = 690.70
    expect(getState().traders[traderId].cash).toBe(690.7);
  });

  it("writes the bought trade to localStorage so it survives a refresh", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    setEthPrice(3300);

    expect(getState().buy("ETHUSDT", 0.5).ok).toBe(true);

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.version).toBe(9);
    expect(stored.state.trades.at(-1)).toMatchObject({
      traderId: "demo-1",
      symbol: "ETHUSDT",
      side: "BUY",
      quantity: 0.5,
      price: 3300,
    });
    expect(stored.state.traders["demo-1"].cash).toBe(2535.55);
    expect(stored.state).not.toHaveProperty("prices");
  });
});

describe("sell (TR-9)", () => {
  const setEthPrice = (price: number) =>
    getState().updatePrice("ETHUSDT", price, 0);

  const ethAvgEntry = (traderId: string) =>
    positionAverageEntry(
      getState().trades.filter(
        (trade) => trade.traderId === traderId && trade.symbol === "ETHUSDT",
      ),
    );

  it("rejects when nobody is logged in, leaving cash and trades unchanged", () => {
    setEthPrice(3500);
    const cash = getState().traders["demo-1"].cash;
    const count = getState().trades.length;

    const result = getState().sell("ETHUSDT", 1);

    expect(result.ok).toBe(false);
    expect(getState().traders["demo-1"].cash).toBe(cash);
    expect(getState().trades).toHaveLength(count);
  });

  it("rejects while the price has not loaded, leaving cash and trades unchanged", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    const cash = getState().traders["demo-1"].cash;
    const count = getState().trades.length;

    const result = getState().sell("ETHUSDT", 1);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/price/i);
    expect(getState().traders["demo-1"].cash).toBe(cash);
    expect(getState().trades).toHaveLength(count);
  });

  it("rejects every invalid order without touching cash or trades", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    setEthPrice(3500);
    getState().updatePrice("BTCUSDT", 60000, 0);
    const cash = getState().traders["demo-1"].cash;
    const count = getState().trades.length;

    const cases: [Symbol, number][] = [
      ["ETHUSDT", 0], // not positive
      ["ETHUSDT", -1], // negative
      ["ETHUSDT", Number.NaN], // not finite
      ["ETHUSDT", Number.POSITIVE_INFINITY], // not finite
      ["ETHUSDT", 0.0000001], // 7 decimals
      ["ETHUSDT", 0.00001], // $0.035 — under the $1 minimum
      ["BTCUSDT", 1], // not owned
      ["ETHUSDT", 3], // overselling: demo-1 only holds 2 ETH
    ];

    for (const [symbol, quantity] of cases) {
      expect(getState().sell(symbol, quantity).ok).toBe(false);
    }

    expect(getState().traders["demo-1"].cash).toBe(cash);
    expect(getState().trades).toHaveLength(count);
  });

  it("sells part of a position: raises cash by proceeds, realized P&L +393.40, avg entry unchanged", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    setEthPrice(3500);

    const result = getState().sell("ETHUSDT", 1);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.trade).toMatchObject({
        traderId: "demo-1",
        symbol: "ETHUSDT",
        side: "SELL",
        quantity: 1,
        price: 3500,
        fee: 3.5, // 0.1% of 3,500
        realizedPnL: 393.4, // 3,496.50 − 1 × 3,103.10
      });
      expect(result.trade.id).not.toMatch(/^t-\d+$/);
      expect(getState().trades.at(-1)).toEqual(result.trade);
    }
    // cash 4,187.20 + 3,496.50
    expect(getState().traders["demo-1"].cash).toBe(7683.7);
    expect(getState().trades).toHaveLength(SEED_TRADES.length + 1);

    // position shrinks to 1 ETH, average entry is still 3,103.10
    const mine = getState().trades.filter((t) => t.traderId === "demo-1");
    expect(getPositions(mine)).toEqual([{ symbol: "ETHUSDT", quantity: 1 }]);
    expect(round2(ethAvgEntry("demo-1"))).toBe(3103.1);
  });

  it("sells the whole position: it disappears and the avg entry is forgotten", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    setEthPrice(3500);

    const result = getState().sell("ETHUSDT", 2);

    expect(result.ok).toBe(true);
    // cash 4,187.20 + (7,000 − 7.00)
    expect(getState().traders["demo-1"].cash).toBe(11180.2);
    if (result.ok) {
      expect(result.trade.realizedPnL).toBe(786.8); // 6,993 − 2 × 3,103.10
    }
    const mine = getState().trades.filter((t) => t.traderId === "demo-1");
    expect(getPositions(mine)).toEqual([]);
    expect(ethAvgEntry("demo-1")).toBe(0);

    // and selling again is now rejected — nothing is owned any more
    const again = getState().sell("ETHUSDT", 1);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error).toMatch(/don't own any ETH/i);
    expect(getState().traders["demo-1"].cash).toBe(11180.2);
  });

  it("reproduces the doc 02 worked example end to end from a fresh account", () => {
    const registered = getState().registerTrader({
      username: "worked_example",
      password: "secret",
      nickname: "WorkedExample",
    });
    expect(registered.ok).toBe(true);
    if (!registered.ok) return;
    const traderId = registered.trader.id;
    useAuthStore.setState({ activeTraderId: traderId });
    const cash = () => getState().traders[traderId].cash;

    setEthPrice(3000);
    expect(getState().buy("ETHUSDT", 2).ok).toBe(true); // 6,000 + 6.00
    expect(cash()).toBe(3994);

    setEthPrice(3300);
    expect(getState().buy("ETHUSDT", 1).ok).toBe(true); // 3,300 + 3.30
    expect(cash()).toBe(690.7);
    expect(round2(ethAvgEntry(traderId))).toBe(3103.1);

    setEthPrice(3500);
    const sold = getState().sell("ETHUSDT", 1);
    expect(sold.ok).toBe(true);
    if (sold.ok) expect(sold.trade.realizedPnL).toBe(393.4);
    expect(cash()).toBe(4187.2);

    // 2 ETH left at the same average entry
    const mine = getState().trades.filter((t) => t.traderId === traderId);
    expect(getPositions(mine)).toEqual([{ symbol: "ETHUSDT", quantity: 2 }]);
    expect(round2(ethAvgEntry(traderId))).toBe(3103.1);
  });

  it("writes the sold trade to localStorage so it survives a refresh", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    setEthPrice(3500);

    expect(getState().sell("ETHUSDT", 1).ok).toBe(true);

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.version).toBe(9);
    expect(stored.state.trades.at(-1)).toMatchObject({
      traderId: "demo-1",
      symbol: "ETHUSDT",
      side: "SELL",
      quantity: 1,
      price: 3500,
      realizedPnL: 393.4,
    });
    expect(stored.state.traders["demo-1"].cash).toBe(7683.7);
    expect(stored.state).not.toHaveProperty("prices");
  });

  it("keeps tradeSide out of localStorage (in-memory only)", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    getState().setTradeSide("SELL");

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.state).not.toHaveProperty("tradeSide");
    expect(stored.state).not.toHaveProperty("selectedSymbol");
  });
});

describe("connectionStatus (TR-11)", () => {
  it("moves through the statuses with setConnectionStatus", () => {
    useTradingStore.setState({ connectionStatus: "connecting" });
    expect(getState().connectionStatus).toBe("connecting");

    getState().setConnectionStatus("live");
    expect(getState().connectionStatus).toBe("live");

    getState().setConnectionStatus("reconnecting");
    expect(getState().connectionStatus).toBe("reconnecting");

    getState().setConnectionStatus("offline");
    expect(getState().connectionStatus).toBe("offline");
  });

  it("never persists the connection status (live data stays out of localStorage)", () => {
    getState().setConnectionStatus("offline");

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.state).not.toHaveProperty("connectionStatus");
  });

  it("never persists the feedUpdating flag either (RES-4)", () => {
    getState().setFeedUpdating(true);

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.state).not.toHaveProperty("feedUpdating");
  });
});

describe("TRADE-8 (the feed must be live to trade)", () => {
  const PAUSED = "The price feed is down — trading is paused until it reconnects.";

  beforeEach(() => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    useTradingStore.setState({
      prices: { ETHUSDT: { price: 3300, changePct24h: 0 } },
    });
  });

  it("refuses to buy while the feed is not live, leaving cash and trades untouched", () => {
    useTradingStore.setState({ connectionStatus: "reconnecting" });

    const result = getState().buy("ETHUSDT", 0.5);

    expect(result).toEqual({ ok: false, error: PAUSED });
    expect(getState().traders["demo-1"].cash).toBe(4187.2);
    expect(getState().trades).toHaveLength(SEED_TRADES.length);
  });

  it("refuses to sell while the feed is not live, leaving the position untouched", () => {
    useTradingStore.setState({ connectionStatus: "offline" });

    const result = getState().sell("ETHUSDT", 1);

    expect(result).toEqual({ ok: false, error: PAUSED });
    expect(getState().traders["demo-1"].cash).toBe(4187.2);
    expect(getState().trades).toHaveLength(SEED_TRADES.length);
  });

  it("allows both again once the feed is live", () => {
    useTradingStore.setState({ connectionStatus: "live" });

    expect(getState().buy("ETHUSDT", 0.5).ok).toBe(true);
    expect(getState().sell("ETHUSDT", 0.5).ok).toBe(true);
  });
});

describe("alerts (TR-15, ALERT-1/ALERT-3)", () => {
  it("adds an enabled alert for the active trader", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });

    const result = getState().addAlert({
      symbol: "BTCUSDT",
      target: 70000,
      direction: "ABOVE",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.alert).toMatchObject({
      traderId: "demo-1",
      symbol: "BTCUSDT",
      target: 70000,
      direction: "ABOVE",
      enabled: true,
    });
    expect(getState().alerts).toEqual([result.alert]);
  });

  it("rejects a logged-out caller and a non-positive target", () => {
    const loggedOut = getState().addAlert({
      symbol: "BTCUSDT",
      target: 70000,
      direction: "ABOVE",
    });
    expect(loggedOut).toEqual({ ok: false, error: "Log in first." });

    useAuthStore.setState({ activeTraderId: "demo-1" });
    for (const target of [0, -5, Number.NaN]) {
      const bad = getState().addAlert({
        symbol: "BTCUSDT",
        target,
        direction: "ABOVE",
      });
      expect(bad.ok).toBe(false);
    }
    expect(getState().alerts).toEqual([]);
  });

  it("pauses and resumes only that alert", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    getState().addAlert({ symbol: "BTCUSDT", target: 70000, direction: "ABOVE" });
    getState().addAlert({ symbol: "ETHUSDT", target: 3000, direction: "BELOW" });
    const [first, second] = getState().alerts;

    getState().setAlertEnabled(first.id, false);
    expect(getState().alerts.find((a) => a.id === first.id)?.enabled).toBe(false);
    expect(getState().alerts.find((a) => a.id === second.id)?.enabled).toBe(true);

    getState().setAlertEnabled(first.id, true);
    expect(getState().alerts.find((a) => a.id === first.id)?.enabled).toBe(true);
  });

  it("deletes only that alert", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    getState().addAlert({ symbol: "BTCUSDT", target: 70000, direction: "ABOVE" });
    getState().addAlert({ symbol: "ETHUSDT", target: 3000, direction: "BELOW" });
    const [first, second] = getState().alerts;

    getState().deleteAlert(first.id);

    expect(getState().alerts).toHaveLength(1);
    expect(getState().alerts[0].id).toBe(second.id);
  });

  it("fires exactly once — the second call gets null", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    const result = getState().addAlert({
      symbol: "BTCUSDT",
      target: 70000,
      direction: "ABOVE",
    });
    if (!result.ok) throw new Error("setup failed");

    // the crossing: the caller gets the alert back to build its message
    expect(getState().fireAlert(result.alert.id)).toMatchObject({
      symbol: "BTCUSDT",
      target: 70000,
      direction: "ABOVE",
    });
    // the next price tick: silent no-op
    expect(getState().fireAlert(result.alert.id)).toBeNull();
    // switched off, not deleted — it stays in the list
    expect(getState().alerts).toHaveLength(1);
    expect(getState().alerts[0].enabled).toBe(false);
  });

  it("never fires a paused alert", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    const result = getState().addAlert({
      symbol: "BTCUSDT",
      target: 70000,
      direction: "ABOVE",
    });
    if (!result.ok) throw new Error("setup failed");
    getState().setAlertEnabled(result.alert.id, false);

    expect(getState().fireAlert(result.alert.id)).toBeNull();
    expect(getState().alerts[0].enabled).toBe(false);
  });

  it("requests browser permission on the first alert only", () => {
    const requestPermission = vi.fn().mockResolvedValue("granted");
    vi.stubGlobal("Notification", { permission: "default", requestPermission });
    useAuthStore.setState({ activeTraderId: "demo-1" });

    getState().addAlert({ symbol: "BTCUSDT", target: 70000, direction: "ABOVE" });
    expect(requestPermission).toHaveBeenCalledTimes(1);

    // the browser now reports granted — never prompt again
    vi.stubGlobal("Notification", { permission: "granted", requestPermission });
    getState().addAlert({ symbol: "ETHUSDT", target: 3000, direction: "BELOW" });
    expect(requestPermission).toHaveBeenCalledTimes(1);
  });
});

describe("alerts persistence (TR-15)", () => {
  it("gives an old payload an empty alerts array", () => {
    const result = migratePersisted({ traders: SEED_TRADERS });

    expect(result.alerts).toEqual([]);
  });

  it("keeps the alerts a payload already has", () => {
    const alerts = [
      {
        id: "a-1",
        traderId: "demo-1",
        symbol: "BTCUSDT" as const,
        target: 70000,
        direction: "ABOVE" as const,
        enabled: true,
      },
    ];

    const result = migratePersisted({
      traders: SEED_TRADERS,
      trades: SEED_TRADES,
      alerts,
    });

    expect(result.alerts).toEqual(alerts);
  });
});

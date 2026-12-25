import { beforeEach, describe, expect, it } from "vitest";
import { migratePersisted, useTradingStore } from "./useTradingStore";
import { SEED_TRADERS } from "../data/seedTraders";
import { SEED_TRADES } from "../data/seedTrades";

const STORAGE_KEY = "trading-store";

const getState = () => useTradingStore.getState();

beforeEach(() => {
  useTradingStore.setState({ traders: SEED_TRADERS, trades: SEED_TRADES, prices: {} });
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
      expect(trader.settings).toEqual({ welcomeDismissed: false });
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
        settings: { welcomeDismissed: false },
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

describe("persistence (partialize)", () => {
  it("persists traders and trades — never live prices", () => {
    useTradingStore.setState({
      prices: { BTCUSDT: { price: 67234.51, changePct24h: 1.87 } },
    });

    const partial = useTradingStore.persist.getOptions().partialize?.(
      useTradingStore.getState(),
    );

    expect(partial).toBeDefined();
    expect(Object.keys(partial!)).toEqual(["traders", "trades"]);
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
    expect(stored.version).toBe(5);
    expect(stored.state.trades).toHaveLength(SEED_TRADES.length + 1);
    expect(stored.state.trades).toContainEqual(newTrade);
    // live prices still never written
    expect(stored.state).not.toHaveProperty("prices");
  });
});

describe("migratePersisted (old persisted data → v5)", () => {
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

  it("keeps user-created traders, only adding the new settings field", () => {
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
      settings: { welcomeDismissed: false },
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

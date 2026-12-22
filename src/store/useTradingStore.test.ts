import { beforeEach, describe, expect, it } from "vitest";
import { useTradingStore } from "./useTradingStore";
import { SEED_TRADERS } from "../data/seedTraders";

const getState = () => useTradingStore.getState();

beforeEach(() => {
  useTradingStore.setState({ traders: SEED_TRADERS, prices: {} });
});

describe("selectTraderById", () => {
  it("returns the seeded trader for a known id", () => {
    const trader = getState().selectTraderById("demo-1");

    expect(trader).toMatchObject({
      id: "demo-1",
      username: "trader_a",
      nickname: "Trader A",
      cash: 10000,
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
  it("seeds 25 demo traders with 10,000 cash", () => {
    const traders = Object.values(getState().traders);

    expect(traders).toHaveLength(25);
    for (const trader of traders) {
      expect(trader.isDemo).toBe(true);
      expect(trader.cash).toBe(10000);
    }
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
      });
    }
  });
});

describe("persistence (partialize)", () => {
  it("persists traders only — never live prices", () => {
    useTradingStore.setState({
      prices: { BTCUSDT: { price: 67234.51, changePct24h: 1.87 } },
    });

    const partial = useTradingStore.persist.getOptions().partialize?.(
      useTradingStore.getState(),
    );

    expect(partial).toBeDefined();
    expect(Object.keys(partial!)).toEqual(["traders"]);
    expect(partial).not.toHaveProperty("prices");
    expect(partial).not.toHaveProperty("connection");
  });
});

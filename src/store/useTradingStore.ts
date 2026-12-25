import { create } from "zustand";
import type { Symbol, Trade, Trader } from "../types/trading";
import { SEED_TRADERS } from "../data/seedTraders";
import { persist } from "zustand/middleware";
import { SEED_TRADES } from "../data/seedTrades";

export type Price = {
  price: number;
  changePct24h: number;
};
type RegisterResult =
  | { ok: true; trader: Trader }
  | { ok: false; field: "username" | "nickname"; error: string };

/** The shape we save: live data (prices, connection) never goes in here. */
type PersistedState = { traders: Record<string, Trader>; trades: Trade[] };

/**
 * v1/v2 stored only { traders } — trades did not exist yet. Fill the gaps:
 * - demo traders    → re-synced from the current seeds, so their cash always
 *                     matches SEED_TRADES (see seedCash.test)
 * - user-created traders → untouched, they have no trades
 * - every trader    → gains `settings` (v5), keeping any flag already set
 *
 * Seed trades are regenerated whenever the seed data changes (that is why the
 * persist version gets bumped with it). Seeds have ids `t-1…t-N`; any trade with
 * a different id is the user's own and is kept.
 *
 * NOTE for TR-8+: once traders can place real trades, the seed data must stop
 * changing, or this replacement would wipe them.
 */
export function migratePersisted(persisted: unknown): PersistedState {
  const old = (persisted ?? {}) as Partial<PersistedState>;
  const traders = { ...(old.traders ?? {}) };

  // flags already set by the user — the seed spread below would overwrite them
  const previouslyDismissed = new Set(
    Object.entries(old.traders ?? {})
      .filter(([, trader]) => trader.settings?.welcomeDismissed)
      .map(([id]) => id),
  );

  for (const [id, seed] of Object.entries(SEED_TRADERS)) {
    traders[id] = { ...traders[id], ...seed };
  }

  for (const [id, trader] of Object.entries(traders)) {
    traders[id] = {
      ...trader,
      settings: { welcomeDismissed: previouslyDismissed.has(id) },
    };
  }

  const userTrades = (old.trades ?? []).filter(
    (trade) => !/^t-\d+$/.test(trade.id),
  );

  return { traders, trades: [...SEED_TRADES, ...userTrades] };
}

type TradingState = {
  prices: Partial<Record<Symbol, Price>>;
  updatePrice: (symbol: Symbol, price: number, changePct24h: number) => void;
  traders: Record<string, Trader>;
  trades: Trade[];
  addTrader: () => void;
  selectTraderById: (id: string) => Trader | undefined;
  selectTraderByUsername: (username: string) => Trader | undefined;
  selectTraderByNickname: (nickname: string) => Trader | undefined;
  registerTrader: (input: {
    username: string;
    password: string;
    nickname: string;
  }) => RegisterResult;
  /** EMP-4: hides the welcome note for good (persisted with the trader). */
  dismissWelcome: (traderId: string) => void;
};

export const useTradingStore = create<TradingState>()(
  persist(
    (set, get) => ({
      prices: {},
      traders: SEED_TRADERS,
      updatePrice: (symbol, price, changePct24h) =>
        set((state) => ({
          prices: {
            ...state.prices,
            [symbol]: { price, changePct24h },
          },
        })),
      trades: SEED_TRADES,
      addTrader: () =>
        set((state) => {
          const id = crypto.randomUUID();
          const newTrader: Trader = {
            id,
            username: `test-${id.slice(0, 6)}`,
            password: "test123",
            nickname: `Test_${id.slice(0, 6)}`,
            cash: 10000,
            joinedAt: Date.now(),
            isDemo: false,
            settings: { welcomeDismissed: false },
          };
          return { traders: { ...state.traders, [id]: newTrader } };
        }),
      selectTraderById: (id: string) => {
        return get().traders[id];
      },
      selectTraderByUsername: (username: string) => {
        const find = username.trim().toLowerCase();
        return Object.values(get().traders).find((t) => t.username === find);
      },
      selectTraderByNickname: (nickname: string) => {
        const find = nickname.trim().toLowerCase();
        return Object.values(get().traders).find(
          (t) => t.nickname.trim().toLowerCase() === find,
        );
      },
      registerTrader: (input) => {
        if (get().selectTraderByUsername(input.username)) {
          return {
            ok: false,
            field: "username",
            error: "Username is already taken.",
          };
        }
        if (get().selectTraderByNickname(input.nickname)) {
          return {
            ok: false,
            field: "nickname",
            error: "Nickname is already taken.",
          };
        }
        const id = crypto.randomUUID();
        const newTrader: Trader = {
          id,
          username: input.username,
          password: input.password,
          nickname: input.nickname,
          cash: 10000,
          joinedAt: Date.now(),
          isDemo: false,
          settings: { welcomeDismissed: false },
        };
        set((state) => ({
          traders: { ...state.traders, [id]: newTrader },
        }));
        return { ok: true, trader: newTrader };
      },
      dismissWelcome: (traderId) => {
        const trader = get().traders[traderId];
        if (!trader) return;
        set((state) => ({
          traders: {
            ...state.traders,
            [traderId]: {
              ...trader,
              settings: { ...trader.settings, welcomeDismissed: true },
            },
          },
        }));
      },
    }),
    {
      name: "trading-store",
      partialize: (state) => ({
        traders: state.traders,
        trades: state.trades,
      }),
      version: 5,
      migrate: (persisted) => migratePersisted(persisted),
    },
  ),
);

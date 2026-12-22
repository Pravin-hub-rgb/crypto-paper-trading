import { create } from "zustand";
import type { Symbol, Trader } from "../types/trading";
import { SEED_TRADERS } from "../data/seedTraders";
import { persist } from "zustand/middleware";

type Price = {
  price: number;
  changePct24h: number;
};
type RegisterResult =
  | { ok: true; trader: Trader }
  | { ok: false; field: "username" | "nickname"; error: string };
type TradingState = {
  prices: Partial<Record<Symbol, Price>>;
  updatePrice: (symbol: Symbol, price: number, changePct24h: number) => void;
  traders: Record<string, Trader>;
  addTrader: () => void;
  selectTraderById: (id: string) => Trader | undefined;
  selectTraderByUsername: (username: string) => Trader | undefined;
  selectTraderByNickname: (nickname: string) => Trader | undefined;
  registerTrader: (input: {
    username: string;
    password: string;
    nickname: string;
  }) => RegisterResult;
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
        };
        set((state) => ({
          traders: { ...state.traders, [id]: newTrader },
        }));
        return { ok: true, trader: newTrader };
      },
    }),
    {
      name: "trading-store",
      partialize: (state) => ({ traders: state.traders }),
      version: 1,
    },
  ),
);

import { create } from "zustand";
import type { Symbol } from "../types/trading";

type Price = {
  price: number;
  changePct24h: number;
};

type TradingState = {
  prices: Partial<Record<Symbol, Price>>;
  updatePrice: (symbol: Symbol, price: number, changePct24h: number) => void;
};

export const useTradingStore = create<TradingState>()((set) => ({
  prices: {},
  updatePrice: (symbol, price, changePct24h) =>
    set((state) => ({
      prices: {
        ...state.prices,
        [symbol]: { price, changePct24h },
      },
    })),
}));

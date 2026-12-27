import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useTradingStore } from "./useTradingStore";
import { AUTH_STORAGE_KEY } from "../constants/storage";

type LoginResult = { ok: true } | { ok: false; error: string };

type AuthState = {
  activeTraderId: string | null;
  logIn: (username: string, password: string) => LoginResult;
  logInAsTrader: (id: string) => void;
  logout: () => void;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      activeTraderId: null,
      logIn: (username, password) => {
        const trader = useTradingStore
          .getState()
          .selectTraderByUsername(username);
        if (!trader || trader.password !== password) {
          return { ok: false, error: "Username or password is incorrect." };
        }
        set({ activeTraderId: trader.id });
        return { ok: true };
      },
      logInAsTrader: (id) => set({ activeTraderId: id }),
      logout: () => set({ activeTraderId: null }),
    }),
    {
      name: AUTH_STORAGE_KEY,
    },
  ),
);

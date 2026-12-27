import { useEffect } from "react";
import { useAuthStore } from "../store/useAuthStore";
import { useTradingStore } from "../store/useTradingStore";
import { useTheme } from "./useTheme";

/**
 * TR-17: applies the signed-in trader's saved settings to the app itself.
 *
 * - SET-1: their theme rides on the `html.dark` class — one toggle repaints
 *   every `dark:` utility and the chart tokens defined in index.css
 * - SET-2: signing in (or switching account) opens on that trader's default
 *   coin. Editing the setting later does NOT yank the coin you're viewing —
 *   it applies the next time the dashboard opens.
 */
export function useApplySettings() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const theme = useTheme();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useEffect(() => {
    if (!activeTraderId) return; // logged out: nothing to seed
    const trader = useTradingStore.getState().traders[activeTraderId];
    if (trader) {
      useTradingStore
        .getState()
        .setSelectedSymbol(trader.settings.defaultSymbol);
    }
  }, [activeTraderId]);
}

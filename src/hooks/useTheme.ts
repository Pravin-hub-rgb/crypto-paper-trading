import { useAuthStore } from "../store/useAuthStore";
import { useTradingStore } from "../store/useTradingStore";
import type { Theme } from "../types/trading";

/**
 * TR-17 (SET-1): the theme the app should currently be in — the signed-in
 * trader's saved choice, or dark while logged out (the default). One string,
 * so subscribers re-render only when the theme actually flips.
 */
export function useTheme(): Theme {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  return useTradingStore((state) =>
    activeTraderId
      ? (state.traders[activeTraderId]?.settings.theme ?? "dark")
      : "dark",
  );
}

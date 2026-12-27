import { useEffect, useRef } from "react";
import { useTradingStore } from "../store/useTradingStore";
import { useAuthStore } from "../store/useAuthStore";
import { useToastStore } from "../store/useToastStore";
import { usePageVisible } from "./usePageVisible";
import { beep } from "../utils/sound";
import type { Alert } from "../types/trading";

const shortName = (symbol: string) => symbol.replace("USDT", "");

const formatTarget = (target: number) =>
  target.toLocaleString(undefined, { maximumFractionDigits: 4 });

/** The crossing rule (ALERT-1): above = price >= target, below = price <= target. */
const isCrossed = (alert: Alert, price: number) =>
  alert.direction === "ABOVE" ? price >= alert.target : price <= alert.target;

/**
 * How long after a tab return a crossing still counts as "while you were
 * away". A window, not a one-shot flag: after sleep the feed reconnects and
 * all 8 symbols tick within milliseconds — a flag consumed by the first
 * (unrelated) update would rob the alerted coin of its suffix. The window
 * covers that burst but expires, so a crossing hours later says the plain
 * "went above" wording instead.
 */
const AWAY_WINDOW_MS = 5000;

/**
 * TR-15 (ALERT-2/ALERT-4): watches live prices for the active trader's alerts.
 *
 * A *background* watcher: it subscribes to the store imperatively (never via
 * a React selector), so App never re-renders on price ticks — a selector here
 * would re-render the whole Routes tree about once per second. All state is
 * read fresh through getState() on every tick, so there are no stale closures.
 *
 * - crossed while visible  -> fires now: toast + browser notification
 * - crossed while hidden   -> left enabled; the return check reports it with
 *                             the "while you were away" wording (ALERT-4)
 * - `fireAlert` returns null when the alert was already fired/paused, so the
 *   once-guarantee (ALERT-2) holds even if two ticks race
 */
export function usePriceAlerts() {
  // timestamp until which a crossing still counts as "away"; 0 = not away
  const awayUntilRef = useRef(0);

  // ALERT-4: reuse TR-11's hook — only a real hidden -> visible transition opens the window
  usePageVisible(() => {
    awayUntilRef.current = Date.now() + AWAY_WINDOW_MS;
  });

  useEffect(() => {
    const check = () => {
      const { prices, alerts, traders, fireAlert } = useTradingStore.getState();
      const traderId = useAuthStore.getState().activeTraderId;
      if (!traderId) return; // logged out: nothing to check

      const visible = document.visibilityState === "visible";
      const away = Date.now() < awayUntilRef.current;
      // SET-3: the firing trader's own sound preference (default: on)
      const soundOn = traders[traderId]?.settings.alertSound ?? false;

      for (const alert of alerts) {
        if (!alert.enabled || alert.traderId !== traderId) continue; // paused / fired / someone else's
        const price = prices[alert.symbol]?.price;
        if (price === undefined || !isCrossed(alert, price)) continue;

        // hidden and not just returned: keep it enabled — the return check
        // reports it later with the right wording (ALERT-4)
        if (!visible && !away) continue;

        const fired = fireAlert(alert.id); // null = already fired/paused -> stay silent
        if (!fired) continue;

        // "BTC went above 70,000 [while you were away]"
        const message =
          `${shortName(alert.symbol)} went ${
            alert.direction === "ABOVE" ? "above" : "below"
          } ${formatTarget(alert.target)}${away ? " while you were away" : ""}`;

        useToastStore.getState().show(message); // in-app toast (ALERT-2)
        if (soundOn) beep(); // TR-17 (SET-3)

        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          new Notification("Price alert", { body: message }); // browser (ALERT-2)
        }
      }
    };

    // background watcher: react to price changes only, re-render nothing
    const unsubscribe = useTradingStore.subscribe((state, prev) => {
      if (state.prices !== prev.prices) check();
    });

    return unsubscribe;
  }, []);
}

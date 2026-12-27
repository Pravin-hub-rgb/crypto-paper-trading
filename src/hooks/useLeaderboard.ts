import { useEffect, useState } from "react";
import { useTradingStore } from "../store/useTradingStore";
import { buildLeaderboard, type Leaderboard } from "../utils/trading";

/** NFR-2: the board recalculates at most about once per second. */
const RECALC_INTERVAL_MS = 1000;

/**
 * TR-16 (NFR-2): the leaderboard, rebuilt at most about once a second no
 * matter how fast prices tick.
 *
 * Subscribes to the store imperatively — never through a React selector — so
 * a price tick re-renders nothing until the throttle lets a rebuild through,
 * and then only this hook's consumers (the panel), never App.
 *
 * Leading edge: the first change after a quiet second rebuilds immediately.
 * Trailing edge: everything inside the window coalesces into ONE rebuild at
 * the end, always with the latest state — leading-only would go stale during
 * a fast market, debounce-only would never fire at all.
 */
export function useLeaderboard(): Leaderboard {
  // first paint is a real build, not an empty placeholder
  const [board, setBoard] = useState<Leaderboard>(() => {
    const { traders, trades, prices } = useTradingStore.getState();
    return buildLeaderboard(traders, trades, prices);
  });

  useEffect(() => {
    let lastRun = 0; // no rebuild yet → the very first change goes through
    let timer: ReturnType<typeof setTimeout> | undefined;

    const run = () => {
      lastRun = Date.now();
      const { traders, trades, prices } = useTradingStore.getState();
      setBoard(buildLeaderboard(traders, trades, prices));
    };

    const unsubscribe = useTradingStore.subscribe((state, prev) => {
      if (
        state.traders === prev.traders &&
        state.trades === prev.trades &&
        state.prices === prev.prices
      ) {
        return; // nothing the ranking depends on changed
      }

      const elapsed = Date.now() - lastRun;
      if (elapsed >= RECALC_INTERVAL_MS) {
        if (timer !== undefined) {
          clearTimeout(timer); // it would duplicate this run a moment later
          timer = undefined;
        }
        run();
      } else if (timer === undefined) {
        timer = setTimeout(() => {
          timer = undefined;
          run();
        }, RECALC_INTERVAL_MS - elapsed);
      }
    });

    return () => {
      unsubscribe();
      if (timer !== undefined) clearTimeout(timer);
    };
  }, []);

  return board;
}

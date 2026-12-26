import { useEffect, useRef } from "react";
import { useTradingStore } from "../store/useTradingStore";

/**
 * Retry policy and network events for the price feed (RES-1/RES-2).
 *
 * The socket itself lives in useBinanceWebSocket — this hook only decides
 * *when* to call `reconnect`:
 *  - status "reconnecting" → schedule the next attempt with a growing delay
 *    (1s, 2s, 4s … capped at 30s), resetting the history once the feed is
 *    "live" — the ticket's watch-out: never a reconnect storm
 *  - browser goes offline → status "offline", no retries until `online` fires
 *  - browser comes back online → retry immediately (unless already live)
 */
export function useConnectionMonitor(reconnect: () => void) {
  const status = useTradingStore((state) => state.connectionStatus);
  const setConnectionStatus = useTradingStore((state) => state.setConnectionStatus);
  const attemptRef = useRef(0);

  // a healthy feed forgets its backoff history
  useEffect(() => {
    if (status === "live") attemptRef.current = 0;
  }, [status]);

  // RES-2: a dropped feed schedules its own retry, growing delay, capped
  useEffect(() => {
    if (status !== "reconnecting") return;

    const delay = Math.min(1000 * 2 ** attemptRef.current, 30_000);
    const timer = setTimeout(() => {
      attemptRef.current += 1;
      reconnect();
    }, delay);

    return () => clearTimeout(timer);
  }, [status, reconnect]);

  // the network itself coming or going
  useEffect(() => {
    const goOffline = () => {
      attemptRef.current = 0;
      setConnectionStatus("offline");
    };
    const goOnline = () => {
      if (useTradingStore.getState().connectionStatus === "live") return;
      reconnect();
    };

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [reconnect, setConnectionStatus]);
}

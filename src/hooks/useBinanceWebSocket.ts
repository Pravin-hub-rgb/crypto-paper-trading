import { useCallback, useEffect, useRef } from "react";
import { parseTicker } from "../utils/parseTicker";
import { useTradingStore } from "../store/useTradingStore";

/**
 * One combined miniTicker stream for all coins.
 *
 * Reports an honest feed status to the store (RES-1/RES-2):
 *  - "connecting"   while a socket is being opened
 *  - "live"         only from a real `onopen` — never on a timer
 *  - "reconnecting" when the socket closes on its own
 *  - "offline"      when the browser reports no network
 *
 * This hook only knows *how* to open a socket. *When* to retry is decided by
 * useConnectionMonitor, which calls the `reconnect` returned here.
 */
export function useBinanceWebSocket(symbols: string[]) {
  const updatePrice = useTradingStore((state) => state.updatePrice);
  const setConnectionStatus = useTradingStore((state) => state.setConnectionStatus);

  const socketRef = useRef<WebSocket | null>(null);
  const disposedRef = useRef(false);
  const reconnectRef = useRef<() => void>(() => {});

  useEffect(() => {
    disposedRef.current = false;
    const streamPaths = symbols
      .map((s) => `${s.toLowerCase()}@miniTicker`)
      .join("/");

    const baseUrl = import.meta.env.VITE_BINANCE_WS_URL;
    const url = `${baseUrl}/stream?streams=${streamPaths}`;

    const connect = () => {
      if (disposedRef.current) return;

      // never double-connect: an attempt already in flight or a healthy socket
      const current = socketRef.current;
      if (
        current &&
        (current.readyState === WebSocket.CONNECTING ||
          current.readyState === WebSocket.OPEN)
      ) {
        return;
      }

      // with no network there is nothing to try — wait for the `online` event
      if (navigator.onLine === false) {
        setConnectionStatus("offline");
        return;
      }

      setConnectionStatus("connecting");
      const socket = new WebSocket(url);
      socketRef.current = socket;

      socket.onopen = () => {
        if (socketRef.current === socket) setConnectionStatus("live");
      };

      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          const ticker = parseTicker(payload.data);
          updatePrice(ticker.symbol, ticker.price, ticker.changePct24h);
        } catch (err) {
          console.error("Failed to parse ticker data:", err);
        }
      };

      socket.onclose = () => {
        // ignore the close we caused ourselves on unmount / symbol change
        if (socketRef.current !== socket || disposedRef.current) return;
        setConnectionStatus(navigator.onLine === false ? "offline" : "reconnecting");
      };
    };

    reconnectRef.current = connect;
    connect();

    return () => {
      disposedRef.current = true;
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [symbols, updatePrice, setConnectionStatus]);

  const reconnect = useCallback(() => reconnectRef.current(), []);

  return { reconnect };
}

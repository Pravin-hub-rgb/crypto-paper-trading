import { useEffect } from "react";
import { parseTicker } from "../utils/parseTicker";
import { useTradingStore } from "../store/useTradingStore";

export function useBinanceWebSocket(symbols: string[]) {
  const updatePrice = useTradingStore((state) => state.updatePrice);
  useEffect(() => {
    const streamPaths = symbols
      .map((s) => `${s.toLowerCase()}@miniTicker`)
      .join("/");

    const baseUrl = import.meta.env.VITE_BINANCE_WS_URL;
    const url = `${baseUrl}/stream?streams=${streamPaths}`;

    const ws = new WebSocket(url);

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        const ticker = parseTicker(payload.data);
        updatePrice(ticker.symbol, ticker.price, ticker.changePct24h);
      } catch (err) {
        console.error("Failed to parse ticker data:", err);
      }
    };

    return () => {
      ws.close();
    };
  }, [symbols]);
}
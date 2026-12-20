import { useEffect } from "react";

export function useBinanceWebSocket(symbols: string[]) {
  useEffect(() => {
    const streamPaths = symbols
      .map((s) => `${s.toLowerCase()}@miniTicker`)
      .join("/");

    const url = `wss://stream.binance.com:9443/stream?streams=${streamPaths}`;

    const ws = new WebSocket(url);

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        console.log(payload);
      } catch (err) {
        console.error("Failed to parse ticker data:", err);
      }
    };

    return () => {
      ws.close();
    };
  }, [symbols]);
}

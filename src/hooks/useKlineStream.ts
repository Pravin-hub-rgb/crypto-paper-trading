import { useEffect, useRef } from "react";
import { mapKline, type BinanceKline, type KlineInterval } from "../services/binance";
import type { Candle } from "../types/charts";

const BASE_URL = import.meta.env.VITE_BINANCE_WS_URL || "wss://stream.binance.com:9443";

export function useKlineStream(
  symbol: string,
  interval: KlineInterval,
  onUpdate: (candle: Candle, isFinal: boolean) => void
) {
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    const ws = new WebSocket(`${BASE_URL}/ws/${symbol.toLowerCase()}@kline_${interval}`);

    ws.onmessage = (event) => {
      const { k } = JSON.parse(event.data);
      if (!k) return;

      const rawKline: BinanceKline = [k.t, k.o, k.h, k.l, k.c, k.v, k.T];
      onUpdateRef.current(mapKline(rawKline), k.x);
    };

    return () => {
      ws.onmessage = null;
      ws.close();
    };
  }, [symbol, interval]);
}
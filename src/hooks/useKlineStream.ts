import { useEffect, useRef } from "react";
import { mapKline, type BinanceKline, type KlineInterval } from "../services/binance";
import type { Candle } from "../types/charts";

const BASE_URL = import.meta.env.VITE_BINANCE_WS_URL || "wss://stream.binance.com:9443";

/**
 * Live kline stream for one coin/timeframe.
 *
 * The chart socket reconnects on its own with the same backoff policy as the
 * ticker (1s, 2s, 4s … capped at 30s, reset on a successful open). It does
 * not touch `connectionStatus` — that status describes the ticker feed, which
 * every price on the page reads; a dropped chart socket recovers quietly and
 * the chart refills when the shared feed reports live again (RES-3).
 */
export function useKlineStream(
  symbol: string,
  interval: KlineInterval,
  onUpdate: (candle: Candle, isFinal: boolean) => void,
  onReconnect?: () => void
) {
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  const onReconnectRef = useRef(onReconnect);
  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  useEffect(() => {
    let disposed = false;
    let attempt = 0;
    let everOpened = false;
    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      ws = new WebSocket(`${BASE_URL}/ws/${symbol.toLowerCase()}@kline_${interval}`);

      ws.onopen = () => {
        attempt = 0; // a healthy socket forgets the backoff history
        // RES-3: candles may have been missed while we were away — tell the
        // caller to backfill from REST (the first open has no gap to fill)
        if (everOpened) onReconnectRef.current?.();
        everOpened = true;
      };

      ws.onmessage = (event) => {
        const { k } = JSON.parse(event.data);
        if (!k) return;

        const rawKline: BinanceKline = [k.t, k.o, k.h, k.l, k.c, k.v, k.T];
        onUpdateRef.current(mapKline(rawKline), k.x);
      };

      ws.onclose = () => {
        if (disposed) return;
        timer = setTimeout(
          () => {
            attempt += 1;
            connect();
          },
          Math.min(1000 * 2 ** attempt, 30_000),
        );
      };
    };

    connect();

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      ws?.close(); // onclose sees `disposed` → no retry after unmount
    };
  }, [symbol, interval]);
}

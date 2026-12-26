import { useState, useEffect, useCallback } from "react";
import TradingCharts from "./TradingCharts";
import { fetchKlines, type KlineInterval } from "../services/binance";
import { useKlineStream } from "../hooks/useKlineStream";
import type { Candle } from "../types/charts";

const TIMEFRAMES: { label: string; value: KlineInterval }[] = [
  { label: '1m', value: '1m' },
  { label: '5m', value: '5m' },
  { label: '15m', value: '15m' },
  { label: '1h', value: '1h' },
  { label: '1d', value: '1d' },
];

interface ChartPanelProps {
  symbol?: string;
}

export default function ChartPanel({ symbol = "BTCUSDT" }: ChartPanelProps) {
  const [interval, setInterval] = useState<KlineInterval>("1m");

  return (
    <div className="flex flex-col border border-white/10 rounded-lg bg-black/40 p-4">
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-semibold text-gray-300">{symbol}</span>
        <div className="flex gap-1 bg-white/5 p-1 rounded-md">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.value}
              onClick={() => setInterval(tf.value)}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                interval === tf.value
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>
      {/* key remounts the canvas on coin/timeframe change, so history and tick state reset cleanly */}
      <ChartCanvas key={`${symbol}-${interval}`} symbol={symbol} interval={interval} />
    </div>
  );
}

function ChartCanvas({ symbol, interval }: { symbol: string; interval: KlineInterval }) {
  const [data, setData] = useState<Candle[]>([]);
  const [tick, setTick] = useState<Candle | null>(null);

  // Load historical klines once per mount (coin or timeframe change remounts this)
  useEffect(() => {
    const controller = new AbortController();

    fetchKlines(symbol, interval, 100, controller.signal)
      .then((history) => setData(history))
      .catch((err) => {
        if (err.name !== 'AbortError') console.error(err);
      });

    return () => controller.abort();
  }, [symbol, interval]);

  // Live tick: forwarded to the chart, which applies it with series.update()
  const handleKlineUpdate = useCallback((newCandle: Candle, _isFinal: boolean) => {
    setTick(newCandle);
  }, []);

  // Connect live WebSocket stream
  useKlineStream(symbol, interval, handleKlineUpdate);

  return <TradingCharts data={data} tick={tick} />;
}

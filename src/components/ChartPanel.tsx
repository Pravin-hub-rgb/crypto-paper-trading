import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import TradingCharts from "./TradingCharts";
import IndicatorPane from "./IndicatorPane";
import { fetchKlines, type KlineInterval } from "../services/binance";
import { useKlineStream } from "../hooks/useKlineStream";
import { usePageVisible } from "../hooks/usePageVisible";
import { sma, rsi, macd, type MacdPoint } from "../utils/indicators";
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

interface IndicatorToggles {
  sma: boolean;
  rsi: boolean;
  macd: boolean;
}

// the indicator series computed from the accumulated closes of finished candles
interface IndicatorState {
  times: number[];
  sma: (number | null)[];
  rsi: (number | null)[];
  macd: (MacdPoint | null)[];
}

export default function ChartPanel({ symbol = "BTCUSDT" }: ChartPanelProps) {
  const [interval, setInterval] = useState<KlineInterval>("1m");
  const [indicators, setIndicators] = useState<IndicatorToggles>({
    sma: false,
    rsi: false,
    macd: false,
  });

  return (
    <div className="flex flex-col flex-1 border border-white/10 rounded-lg bg-black/40 p-4">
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
      {/* TR-14: indicator toggles, off by default (per the ticket) */}
      <div className="flex items-center gap-3 mb-4">
        <span className="text-xs text-gray-400">Indicators:</span>
        {(
          [
            { key: "sma", label: "SMA20" },
            { key: "rsi", label: "RSI14" },
            { key: "macd", label: "MACD" },
          ] as const
        ).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setIndicators((prev) => ({ ...prev, [key]: !prev[key] }))}
            aria-pressed={indicators[key]}
            className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
              indicators[key]
                ? "bg-blue-600 text-white"
                : "bg-white/5 text-gray-400 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {/* key remounts the canvas on coin/timeframe change, so history and tick state reset cleanly */}
      <ChartCanvas
        key={`${symbol}-${interval}`}
        symbol={symbol}
        interval={interval}
        showSma={indicators.sma}
        showRsi={indicators.rsi}
        showMacd={indicators.macd}
      />
    </div>
  );
}

interface ChartCanvasProps {
  symbol: string;
  interval: KlineInterval;
  showSma: boolean;
  showRsi: boolean;
  showMacd: boolean;
}

function ChartCanvas({ symbol, interval, showSma, showRsi, showMacd }: ChartCanvasProps) {
  const [data, setData] = useState<Candle[]>([]);
  const [tick, setTick] = useState<Candle | null>(null);
  const historyRequestRef = useRef<AbortController | null>(null);

  // --- accumulate the closes of finished candles (history seeds the array,
  // each time a new tick arrives the previous tick has finished) ---
  const closesRef = useRef<number[]>([]);
  const timesRef = useRef<number[]>([]);
  const prevTickRef = useRef<Candle | null>(null);

  // REST history load: one request at a time, aborted on unmount/supersede
  const loadHistory = useCallback(() => {
    historyRequestRef.current?.abort();
    const controller = new AbortController();
    historyRequestRef.current = controller;

    fetchKlines(symbol, interval, 100, controller.signal)
      .then((history) => setData(history))
      .catch((err) => {
        if (err.name !== "AbortError") console.error(err);
      });
  }, [symbol, interval]);

  // Load historical klines once per mount (coin or timeframe change remounts this)
  useEffect(() => {
    loadHistory();
    return () => historyRequestRef.current?.abort();
  }, [loadHistory]);

  // RES-3: the socket dropped and came back �?" candles were missed in between,
  // so reload history from REST. TradingCharts applies it with setData(), a
  // full replace that closes the gap before live ticks resume.
  const handleKlineReconnect = useCallback(() => {
    loadHistory();
  }, [loadHistory]);

  // RES-4: a returning tab reloads recent candles so nothing stays stale
  usePageVisible(loadHistory);

  // Live tick: forwarded to the chart, which applies it with series.update()
  const handleKlineUpdate = useCallback((newCandle: Candle, _isFinal: boolean) => {
    setTick(newCandle);
  }, []);

  // Connect live WebSocket stream
  useKlineStream(symbol, interval, handleKlineUpdate, handleKlineReconnect);

  // (re)seed from fetched history: everything but the last candle is finished,
  // the last one is still forming and gets updated by the live stream
  useEffect(() => {
    if (data.length === 0) return;
    closesRef.current = data.slice(0, -1).map((c) => c.close);
    timesRef.current = data.slice(0, -1).map((c) => c.time);
    prevTickRef.current = data[data.length - 1];
  }, [data]);

  // record a candle only once it has finished — its time must be newer than
  // everything already recorded; repeated ticks of the same candle only
  // refresh the forming candle, never append (duplicate times crash setData)
  useEffect(() => {
    if (!tick) return;
    const times = timesRef.current;
    const prev = prevTickRef.current;
    if (times.length === 0) {
      // no history yet — start the series from the live stream
      times.push(tick.time);
      closesRef.current.push(tick.close);
    } else if (prev && tick.time > prev.time) {
      // the forming candle has closed — record it with its final close
      if (prev.time > times[times.length - 1]) {
        times.push(prev.time);
        closesRef.current.push(prev.close);
      } else if (prev.time === times[times.length - 1]) {
        // already recorded from an earlier tick — replace with the final close
        closesRef.current[closesRef.current.length - 1] = prev.close;
      }
    }
    prevTickRef.current = tick;
  }, [tick]);

  // compute the indicator series whenever data or tick change
  const [indicatorState, setIndicatorState] = useState<IndicatorState | null>(null);
  useEffect(() => {
    setIndicatorState({
      times: timesRef.current,
      sma: sma(closesRef.current, 20),
      rsi: rsi(closesRef.current, 14),
      macd: macd(closesRef.current),
    });
  }, [data, tick]);

  // the SMA line for the main chart (only when the SMA toggle is on)
  const smaIndicator = useMemo(() => {
    if (!showSma || !indicatorState) return undefined;
    return { values: indicatorState.sma, times: indicatorState.times };
  }, [showSma, indicatorState]);

  // TR-19 (NFR-3): the canvas is invisible to assistive tech — a text
  // summary of the latest candle keeps the chart describable
  const latest = tick ?? data[data.length - 1] ?? null;

  return (
    <>
      {latest && (
        <p className="sr-only">
          {symbol} {interval} chart, {data.length} candles loaded. Latest
          candle: open {latest.open}, high {latest.high}, low {latest.low},
          close {latest.close}.
        </p>
      )}
      <TradingCharts data={data} tick={tick} indicators={smaIndicator} />
      {showRsi && indicatorState && (
        <IndicatorPane title="RSI (14)" values={indicatorState.rsi} times={indicatorState.times} />
      )}
      {showMacd && indicatorState && (
        <IndicatorPane
          title="MACD"
          values={indicatorState.macd.map((p) => (p ? p.macd : null))}
          times={indicatorState.times}
        />
      )}
    </>
  );
}

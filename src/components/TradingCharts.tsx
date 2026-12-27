import {
  createChart,
  ColorType,
  CandlestickSeries,
  LineSeries,
  type IChartApi,
  type ISeriesApi,
} from "lightweight-charts";
import { useEffect, useRef } from "react";
import { useTheme } from "../hooks/useTheme";
import type { Candle } from "../types/charts";

interface TradingChartsProps {
  /** History loaded over REST — applied with setData (only when it changes). */
  data?: Candle[];
  /** Latest live candle from the kline stream — applied with update(). */
  tick?: Candle | null;
  /** Optional indicator series (e.g. the SMA from TR-14), aligned with `times`. */
  indicators?: { values: (number | null)[]; times: number[] };
}

const token = (styles: CSSStyleDeclaration, name: string, fallback: string) =>
  styles.getPropertyValue(name).trim() || fallback;

export default function TradingCharts({ data = [], tick = null, indicators }: TradingChartsProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const indicatorSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const theme = useTheme();

  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const styles = getComputedStyle(container);
    const text = token(styles, "--color-text", "#E6EAF2");
    const border = token(styles, "--color-border", "#263049");
    const profit = token(styles, "--color-profit", "#22C55E");
    const loss = token(styles, "--color-loss", "#F6465D");

    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: text,
      },
      grid: {
        vertLines: { color: border },
        horzLines: { color: border },
      },
      width: container.clientWidth || 600,
      height: container.clientHeight || 300,
    });

    chartRef.current = chart;
    seriesRef.current = chart.addSeries(CandlestickSeries, {
      upColor: profit,
      downColor: loss,
      borderUpColor: profit,
      borderDownColor: loss,
      wickUpColor: profit,
      wickDownColor: loss,
    });

    // CHART-4: the chart follows its container (jsdom has no ResizeObserver)
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            chart.applyOptions({
              width: container.clientWidth || 600,
              height: container.clientHeight || 300,
            });
          })
        : null;
    observer?.observe(container);

    return () => {
      observer?.disconnect();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // TR-17 (SET-1): recolor in place when the theme flips — applyOptions, NOT
  // a rebuild, so the loaded candles and the indicator line survive the flip.
  // The ref guard skips the mount pass: the creation effect above already
  // read the current tokens.
  const themeRef = useRef(theme);
  useEffect(() => {
    if (themeRef.current === theme) return;
    themeRef.current = theme;
    const container = chartContainerRef.current;
    const chart = chartRef.current;
    if (!container || !chart) return;

    const styles = getComputedStyle(container);
    const text = token(styles, "--color-text", "#E6EAF2");
    const border = token(styles, "--color-border", "#263049");
    const profit = token(styles, "--color-profit", "#22C55E");
    const loss = token(styles, "--color-loss", "#F6465D");

    chart.applyOptions({
      layout: { textColor: text },
      grid: { vertLines: { color: border }, horzLines: { color: border } },
    });
    seriesRef.current?.applyOptions({
      upColor: profit,
      downColor: loss,
      borderUpColor: profit,
      borderDownColor: loss,
      wickUpColor: profit,
      wickDownColor: loss,
    });
    indicatorSeriesRef.current?.applyOptions({ color: profit });
  }, [theme]);

  // TR-14: create the indicator line series once an indicator is provided
  useEffect(() => {
    if (!indicators || indicatorSeriesRef.current || !chartRef.current) return;
    const container = chartContainerRef.current;
    if (!container) return;
    const styles = getComputedStyle(container);
    const profit = token(styles, "--color-profit", "#22C55E");
    indicatorSeriesRef.current = chartRef.current.addSeries(LineSeries, {
      color: profit,
    });
  }, [indicators]);

  // History: full replace, only when it changes (fetch, coin or timeframe switch)
  useEffect(() => {
    seriesRef.current?.setData(data as never[]);
  }, [data]);

  // Live tick: in-place update of the forming candle — never setData here
  useEffect(() => {
    if (!tick || data.length === 0) return;
    seriesRef.current?.update(tick as never);
  }, [tick, data.length]);

  // Feed the indicator values (nulls skipped) onto the line series;
  // when the indicator is toggled off, clear the line instead of keeping it
  useEffect(() => {
    const series = indicatorSeriesRef.current;
    if (!series) return;
    if (!indicators) {
      series.setData([]);
      return;
    }
    const points = indicators.times
      .map((time, i) => ({ time, value: indicators.values[i] }))
      .filter((p) => p.value !== null && p.value !== undefined);
    series.setData(points as never[]);
  }, [indicators]);

  return <div ref={chartContainerRef} className="flex-1"></div>;
}

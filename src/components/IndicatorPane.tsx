import {
  createChart,
  ColorType,
  LineSeries,
  type ISeriesApi,
} from "lightweight-charts";
import { useEffect, useRef } from "react";

interface IndicatorPaneProps {
  /** Chart title (e.g. "RSI (14)"). */
  title?: string;
  /** Indicator values aligned with `times`; null values are skipped. */
  values: (number | null)[];
  /** Times aligned with `values`. */
  times: number[];
}

const token = (styles: CSSStyleDeclaration, name: string, fallback: string) =>
  styles.getPropertyValue(name).trim() || fallback;

export default function IndicatorPane({ title, values, times }: IndicatorPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const seriesRef = useRef<ISeriesApi<"Line"> | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const styles = getComputedStyle(container);
    const text = token(styles, "--color-text", "#E6EAF2");
    const border = token(styles, "--color-border", "#263049");
    const color = token(styles, "--color-profit", "#22C55E");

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
      height: 200,
    });

    seriesRef.current = chart.addSeries(LineSeries, {
      color,
    });

    // follow the container (jsdom has no ResizeObserver)
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => chart.applyOptions({ width: container.clientWidth || 600 }))
        : null;
    observer?.observe(container);

    return () => {
      observer?.disconnect();
      chart.remove();
      seriesRef.current = null;
    };
  }, []);

  // feed the non-null values onto the line series
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    const points = times
      .map((time, i) => ({ time, value: values[i] }))
      .filter((p) => p.value !== null && p.value !== undefined);
    series.setData(points as never[]);
  }, [values, times]);

  return (
    <div className="mt-4">
      {title && <div className="text-sm font-semibold text-gray-300 mb-1">{title}</div>}
      <div ref={containerRef}></div>
    </div>
  );
}

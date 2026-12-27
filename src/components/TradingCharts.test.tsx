import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TradingCharts from "./TradingCharts";
import { sma } from "../utils/indicators";
import type { Candle } from "../types/charts";

// capture the series the mocked lightweight-charts creates
const chartMock = vi.hoisted(() => ({
  series: [] as Array<{
    type: unknown;
    setDataCalls: unknown[];
    setData: (data: unknown) => void;
    update: (data: unknown) => void;
  }>,
}));

vi.mock("lightweight-charts", () => ({
  createChart: () => ({
    addSeries: (type: unknown) => {
      const s: {
        type: unknown;
        setDataCalls: unknown[];
        setData: (data: unknown) => void;
        update: (data: unknown) => void;
      } = {
        type,
        setDataCalls: [],
        setData: (data: unknown) => {
          s.setDataCalls.push(data);
        },
        update: () => {},
      };
      chartMock.series.push(s);
      return s;
    },
    applyOptions: () => {},
    remove: () => {},
  }),
  ColorType: { Solid: "solid" },
  CandlestickSeries: "Candlestick",
  LineSeries: "Line",
}));

afterEach(() => {
  cleanup();
  chartMock.series.length = 0;
});

const sampleCloses = [
  44, 57.02, 58.06, 57.02, 56.02, 55.02, 54.02, 53.02, 52.02, 51.02, 50.02,
  49.02, 48.02, 47.02, 46.02, 45.02, 44.02, 43.02, 42.02, 41.02, 40.02,
  39.02, 38.02, 37.02, 36.02, 35.02, 34.02, 33.02, 32.02, 31.02,
];

const data: Candle[] = sampleCloses.map((close, i) => ({
  time: i,
  open: close,
  high: close,
  low: close,
  close,
}));

describe("TradingCharts indicator series (TR-14)", () => {
  it("feeds the sma values (nulls skipped) to the line series", () => {
    const values = sma(sampleCloses, 20);
    const times = data.map((c) => c.time);

    render(
      <TradingCharts
        data={data}
        indicators={{ values, times }}
      />,
    );

    const lineSeries = chartMock.series.find((s) => s.type === "Line");
    expect(lineSeries).toBeDefined();
    expect(lineSeries!.setDataCalls.length).toBe(1);
    const points = lineSeries!.setDataCalls[0] as { time: number; value: number }[];
    // the sma is null for the first 19 bars, then 11 values
    expect(points.length).toBe(11);
    expect(points[0].time).toBe(19);
    expect(points[0].value).toBe(values[19]);
    expect(points[10].time).toBe(29);
    expect(points[10].value).toBe(values[29]);
  });

  it("clears the line when the indicator is toggled off", () => {
    const values = sma(sampleCloses, 20);
    const times = data.map((c) => c.time);

    const { rerender } = render(<TradingCharts data={data} indicators={{ values, times }} />);
    const lineSeries = chartMock.series.find((s) => s.type === "Line");
    expect(lineSeries).toBeDefined();
    expect(lineSeries!.setDataCalls.length).toBe(1);

    // SMA toggle off -> the prop disappears -> the line must be emptied
    rerender(<TradingCharts data={data} />);
    expect(lineSeries!.setDataCalls.length).toBe(2);
    expect(lineSeries!.setDataCalls[1]).toEqual([]);
  });
});

export function sma(closes: number[], period: number): (number | null)[] {
  return closes.map((_, i) => {
    if (i < period - 1) return null;
    const window = closes.slice(i - period + 1, i + 1);
    return window.reduce((sum, v) => sum + v, 0) / period;
  });
}

/**
 * TR-14 (RSI): Wilder's RSI, `period` (14).
 * Null until the first average is seeded (index >= period); afterwards the
 * SMMA update is newavg = (prevavg * (period - 1) + newdata) / period.
 */
export function rsi(closes: number[], period: number): (number | null)[] {
  const n = closes.length;
  const out: (number | null)[] = closes.map(() => null);
  if (n <= period) return out;

  // U_i / D_i for i in 1..n-1 (index i corresponds to the change from
  // closes[i-1] to closes[i])
  const ups = new Array<number>(n).fill(0);
  const downs = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) {
    const d = closes[i] - closes[i - 1];
    if (d > 0) ups[i] = d;
    else if (d < 0) downs[i] = -d;
  }

  // seed with the simple average of the first `period` U/D values (i = 1..period)
  let avgUp = 0;
  let avgDown = 0;
  for (let i = 1; i <= period; i++) {
    avgUp += ups[i];
    avgDown += downs[i];
  }
  avgUp /= period;
  avgDown /= period;

  for (let i = period; i < n; i++) {
    if (i > period) {
      avgUp = (avgUp * (period - 1) + ups[i]) / period;
      avgDown = (avgDown * (period - 1) + downs[i]) / period;
    }
    out[i] = avgDown === 0 ? 100 : 100 - 100 / (1 + avgUp / avgDown);
  }
  return out;
}

/** EMA over `closes`, `period` (12, 26, or 9). Null until the window is full. */
function ema(closes: number[], period: number): (number | null)[] {
  const out: (number | null)[] = closes.map(() => null);
  if (closes.length <= period) return out;
  const k = 2 / (period + 1);
  let prev = closes[period - 1];
  for (let i = period; i < closes.length; i++) {
    prev = closes[i] + k * (prev - closes[i]);
    out[i] = prev;
  }
  return out;
}

/** One MACD point: macd, signal and histogram (all null before the window fills). */
export interface MacdPoint {
  macd: number;
  signal: number;
  histogram: number;
}

/** TR-14 (MACD): MACD (12, 26, 9) over `closes`. Null until all windows fill. */
export function macd(closes: number[]): (MacdPoint | null)[] {
  const e1 = ema(closes, 12);
  const e2 = ema(closes, 26);
  const macdArr: (number | null)[] = closes.map((_, i) => {
    if (e1[i] === null || e2[i] === null) return null;
    return e1[i]! - e2[i]!;
  });
  const signal = ema(macdArr.map((v) => v ?? 0), 9);
  return macdArr.map((v, i) => {
    if (v === null || signal[i] === null) return null;
    return { macd: v, signal: signal[i]!, histogram: v - signal[i]! };
  });
}

import type { Candle } from "../types/charts";

export type KlineInterval = '1m' | '5m' | '15m' | '1h' | '1d';

const BINANCE_REST_URL = import.meta.env.VITE_BINANCE_REST_URL || 'https://api.binance.com';

export interface BinanceKline {
  0: number; // Open time
  1: string; // Open price
  2: string; // High price
  3: string; // Low price
  4: string; // Close price
  5: string; // Volume
  6: number; // Close time
  // ... other fields ignored
}

export function mapKline(raw: BinanceKline): Candle {
  return {
    time: Math.floor(raw[0] / 1000),
    open: parseFloat(raw[1]),
    high: parseFloat(raw[2]),
    low: parseFloat(raw[3]),
    close: parseFloat(raw[4]),
  };
}

export async function fetchKlines(
  symbol: string,
  interval: KlineInterval,
  limit = 100,
  signal?: AbortSignal
): Promise<Candle[]> {
  const url = `${BINANCE_REST_URL}/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Failed to fetch klines: ${response.statusText}`);
  }
  const data: BinanceKline[] = await response.json();
  return data.map(mapKline);
}

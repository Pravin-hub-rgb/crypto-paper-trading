import type { Symbol } from "../types/trading"

type RawTicker = {
  s: Symbol
  c: string
  o: string
}

export function parseTicker(data: RawTicker) {
  const price = Number(data.c)
  const open = Number(data.o)
  const changePct24h = ((price - open) / open) * 100

  return { symbol: data.s, price, changePct24h }
}
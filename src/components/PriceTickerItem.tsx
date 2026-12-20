import { useTradingStore } from "../store/useTradingStore";
import type { Symbol } from "../types/trading";

export default function PriceTickerItem({ symbol }: { symbol: Symbol }) {
  const ticker = useTradingStore((state) => state.prices[symbol])
  const isUp = ticker !== undefined && ticker.changePct24h >= 0

  if (!ticker) {
    return <div>{symbol} —</div>
  }

  return (
    <div className="tabular-nums">
      <span>{symbol}</span>{' '}
      <span>{ticker.price}</span>{' '}
      <span className={isUp ? 'text-green-500' : 'text-red-500'}>
        {isUp ? '▲ +' : '▼ '}
        {ticker.changePct24h.toFixed(2)}%
      </span>
    </div>
  )
}
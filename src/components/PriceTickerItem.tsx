import { useTradingStore } from "../store/useTradingStore";
import type { Symbol } from "../types/trading";

function formatPrice(price: number) {
  return price.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

export default function PriceTickerItem({ symbol }: { symbol: Symbol }) {
  const ticker = useTradingStore((state) => state.prices[symbol]);
  const isUp = ticker !== undefined && ticker.changePct24h >= 0;
  const shortName = symbol.replace("USDT", "");

  if (!ticker) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-semibold">{shortName}</span>
        <span className="tabular-nums opacity-50">—</span>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <span className="font-semibold">{shortName}</span>
      <span className="tabular-nums">{formatPrice(ticker.price)}</span>
      <span
        className={
          isUp
            ? "tabular-nums rounded px-1.5 py-0.5 text-xs font-medium bg-green-500/15 text-green-600 dark:text-green-400"
            : "tabular-nums rounded px-1.5 py-0.5 text-xs font-medium bg-red-500/15 text-red-600 dark:text-red-400"
        }
        title="24h change"
      >
        {isUp ? "▲ +" : "▼ "}
        {ticker.changePct24h.toFixed(2)}%
      </span>
    </div>
  );
}

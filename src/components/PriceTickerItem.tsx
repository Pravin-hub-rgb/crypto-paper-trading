import { useTradingStore } from "../store/useTradingStore";
import type { Symbol } from "../types/trading";
import PriceChange from "./PriceChange";

function formatPrice(price: number) {
  return price.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

export default function PriceTickerItem({ symbol }: { symbol: Symbol }) {
  const ticker = useTradingStore((state) => state.prices[symbol]);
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
      <PriceChange changePct24h={ticker.changePct24h} />
    </div>
  );
}

import { useTradingStore } from "../store/useTradingStore";
import type { Symbol } from "../types/trading";
import PriceChange from "./PriceChange";

function formatPrice(price: number) {
  return price.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

export default function PriceTickerItem({ symbol }: { symbol: Symbol }) {
  const ticker = useTradingStore((state) => state.prices[symbol]);
  const feedLive = useTradingStore((state) => state.connectionStatus === "live");
  const shortName = symbol.replace("USDT", "");

  if (!ticker) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <span className="font-semibold">{shortName}</span>
        <span className="tabular-nums opacity-50">—</span>
      </div>
    );
  }

  // RES-1: a stale price must never look live — grey it out with a marker
  const staleTitle = feedLive ? undefined : "Stale price — the feed is down";

  return (
    <div
      className={`flex shrink-0 items-center gap-2 ${feedLive ? "" : "opacity-50"}`}
      title={staleTitle}
    >
      <span className="font-semibold">{shortName}</span>
      <span className="tabular-nums">{formatPrice(ticker.price)}</span>
      <PriceChange changePct24h={ticker.changePct24h} />
    </div>
  );
}

import type { Symbol } from "../types/trading";
import PriceTickerItem from "./PriceTickerItem";

const TICKER_SYMBOLS: Symbol[] = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT"];

export default function PriceTicker() {
  return (
    <section
      aria-label="Live Prices"
      className="border-b border-black/10 bg-black/[0.03] dark:border-white/10 dark:bg-[#0E121A]"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-6 overflow-x-auto px-4 py-2.5 text-sm sm:gap-10">
        {TICKER_SYMBOLS.map((symbol) => (
          <PriceTickerItem key={symbol} symbol={symbol} />
        ))}
      </div>
    </section>
  );
}

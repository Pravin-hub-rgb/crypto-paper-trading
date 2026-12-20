import type { Symbol } from "../types/trading";
import PriceTickerItem from "./PriceTickerItem";

const TICKER_SYMBOLS: Symbol[] = ["BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT"];
export default function PriceTicker() {
  return (
    <section aria-label="Live Prices">
      {TICKER_SYMBOLS.map((symbol) => (
        <PriceTickerItem key={symbol} symbol={symbol} />
      ))}
    </section>
  );
}

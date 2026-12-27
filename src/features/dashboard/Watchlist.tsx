import { useState } from "react";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import PriceChange from "../../components/PriceChange";
import { COINS } from "../../constants/coins";
import type { Symbol } from "../../types/trading";
import type { Price } from "../../store/useTradingStore";

const formatPrice = (price: number) =>
  price.toLocaleString(undefined, { maximumFractionDigits: 4 });

const shortName = (symbol: string) => symbol.replace("USDT", "");

/**
 * TR-13 (WATCH-1/WATCH-2): the active trader's personal watchlist.
 * Rows show the live price and 24h change; clicking a row selects that coin
 * for the chart and trade panel. The add menu only offers coins not watched.
 */
export default function Watchlist() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const trader = useTradingStore((state) =>
    activeTraderId ? state.traders[activeTraderId] : undefined,
  );
  const prices = useTradingStore((state) => state.prices);
  const feedLive = useTradingStore((state) => state.connectionStatus === "live");
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol);
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol);
  const addToWatchlist = useTradingStore((state) => state.addToWatchlist);
  const removeFromWatchlist = useTradingStore((state) => state.removeFromWatchlist);

  const [adding, setAdding] = useState(false);

  if (!trader) return null;

  const watched = trader.watchlist;
  // the add menu only offers coins not already watched (no duplicates)
  const available = COINS.filter((coin) => !watched.includes(coin.symbol));

  return (
    <section
      aria-label="Watchlist"
      className="mt-4 border-t border-black/10 pt-4 dark:border-white/10"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">WATCHLIST</h2>
        <button
          type="button"
          aria-expanded={adding}
          onClick={() => setAdding((open) => !open)}
          className="rounded border border-black/15 px-2 py-0.5 text-xs font-medium dark:border-white/15"
        >
          {adding ? "Close" : "+ Add"}
        </button>
      </div>

      {adding && (
        <div className="mt-2 rounded border border-black/10 p-1 dark:border-white/10">
          {available.length === 0 ? (
            <p className="px-1 py-0.5 text-xs opacity-60">All coins are watched.</p>
          ) : (
            available.map((coin) => (
              <button
                key={coin.symbol}
                type="button"
                onClick={() => {
                  addToWatchlist(coin.symbol);
                  setAdding(false);
                }}
                className="flex w-full items-center justify-between rounded px-1 py-1 text-left text-sm hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:hover:bg-white/10"
              >
                <span className="font-medium">{shortName(coin.symbol)}</span>
                <span className="text-xs opacity-60">{coin.name}</span>
              </button>
            ))
          )}
        </div>
      )}

      {watched.length === 0 ? (
        <p className="mt-2 text-sm opacity-70">No coins watched yet — use + Add.</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {watched.map((symbol) => (
            <WatchRow
              key={symbol}
              symbol={symbol}
              price={prices[symbol]}
              feedLive={feedLive}
              selected={symbol === selectedSymbol}
              onSelect={() => setSelectedSymbol(symbol)}
              onRemove={() => removeFromWatchlist(symbol)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function WatchRow({
  symbol,
  price,
  feedLive,
  selected,
  onSelect,
  onRemove,
}: {
  symbol: Symbol;
  price: Price | undefined;
  feedLive: boolean;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const name = shortName(symbol);
  // RES-1: a stale price must never look live — grey it out with a marker
  const staleTitle = price && !feedLive ? "Stale price — the feed is down" : undefined;

  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        onClick={onSelect}
        title={staleTitle}
        className={`flex flex-1 items-center gap-2 rounded px-1 py-1 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 hover:bg-black/5 dark:hover:bg-white/10 ${
          selected ? "bg-black/5 dark:bg-white/10" : ""
        }`}
      >
        <span className="font-medium">{name}</span>
        {price ? (
          <>
            <span className={`tabular-nums ${feedLive ? "" : "opacity-50"}`}>
              {formatPrice(price.price)}
            </span>
            <PriceChange changePct24h={price.changePct24h} />
          </>
        ) : (
          <span className="tabular-nums opacity-50">—</span>
        )}
      </button>
      <button
        type="button"
        aria-label={`Remove ${name}`}
        onClick={onRemove}
        className="rounded px-1.5 py-0.5 text-xs opacity-60 hover:bg-black/5 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:hover:bg-white/10"
      >
        ✕
      </button>
    </li>
  );
}

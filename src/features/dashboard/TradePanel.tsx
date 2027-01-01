import { useState } from "react";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { useToastStore } from "../../store/useToastStore";
import { COINS } from "../../constants/coins";
import {
  feeFor,
  getPositions,
  positionAverageEntry,
  realizedPnL,
  round2,
} from "../../utils/trading";
import type { Side, Symbol } from "../../types/trading";

const money = (n: number) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const signedMoney = (n: number) => `${n >= 0 ? "+" : "-"}${money(Math.abs(n))}`;

const tabClass = (active: boolean) =>
  `rounded-md px-3 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-40 ${
    active
      ? "bg-blue-600 text-white"
      : "bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"
  }`;

/**
 * TR-8/TR-9 trade panel: Buy side and Sell side for the selected coin.
 * The form only helps the user — the store actions enforce every rule again.
 */
export function TradePanel() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const selectTraderById = useTradingStore((state) => state.selectTraderById);
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol);
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol);
  const tradeSide = useTradingStore((state) => state.tradeSide);
  const setTradeSide = useTradingStore((state) => state.setTradeSide);
  const prices = useTradingStore((state) => state.prices);
  const trades = useTradingStore((state) => state.trades);
  const buy = useTradingStore((state) => state.buy);
  const sell = useTradingStore((state) => state.sell);
  // TRADE-8: the feed must be live before anything can be traded
  const feedLive = useTradingStore((state) => state.connectionStatus === "live");
  const showToast = useToastStore((state) => state.show);

  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState<string | null>(null);

  const trader = activeTraderId ? selectTraderById(activeTraderId) : null;
  const traderTrades = trades.filter(
    (trade) => trade.traderId === trader?.id,
  );
  const positions = getPositions(traderTrades);

  if (!trader) {
    return null;
  }

  const shortName = selectedSymbol.replace("USDT", "");
  const price = prices[selectedSymbol]?.price;
  const owned =
    positions.find((position) => position.symbol === selectedSymbol)
      ?.quantity ?? 0;
  // the Sell side is only available while the coin is held
  const side: Side = tradeSide === "SELL" && owned > 0 ? "SELL" : "BUY";

  const qty = Number(quantity);
  const emptyQuantity = quantity.trim() === "";
  const validQty = !emptyQuantity && Number.isFinite(qty) && qty > 0;
  // the button is only worth pressing when there is a quantity to confirm
  // (price/feed/quantity-invalid reasons are shown separately)
  const confirmDisabled = price === undefined || !feedLive || emptyQuantity;
  const orderValue = validQty && price !== undefined ? qty * price : 0;
  const fee = round2(feeFor(orderValue));
  const total =
    side === "BUY"
      ? round2(orderValue + feeFor(orderValue)) // cost: value + fee
      : round2(orderValue - feeFor(orderValue)); // proceeds: value − fee
  // TR-9: estimate what this sell would realize, using the position's avg entry
  const avgEntry =
    side === "SELL"
      ? positionAverageEntry(
          traderTrades.filter((trade) => trade.symbol === selectedSymbol),
        )
      : 0;
  const estRealizedPnL =
    side === "SELL" && validQty && price !== undefined && qty <= owned
      ? round2(realizedPnL(qty, price, avgEntry))
      : null;

  const handleSelectCoin = (symbol: Symbol) => {
    setSelectedSymbol(symbol);
    setError(null);
    setQuantity("");
    const holdsIt = positions.some((position) => position.symbol === symbol);
    if (!holdsIt) setTradeSide("BUY");
  };

  const handleSelectSide = (next: Side) => {
    setTradeSide(next);
    setError(null);
    setQuantity("");
  };

  const handleConfirm = () => {
    // Frontend checks first — the store actions enforce them again too.
    if (quantity === "" || !Number.isFinite(qty) || qty <= 0) {
      setError("Quantity must be a positive number.");
      return;
    }
    if (!/^\d+(\.\d{1,6})?$/.test(quantity)) {
      setError("Quantity can have up to 6 decimal places.");
      return;
    }
    if (orderValue < 1) {
      setError("Minimum order value is $1.");
      return;
    }

    if (side === "SELL") {
      if (qty > owned) {
        setError(`You can only sell up to ${owned} ${shortName}.`);
        return;
      }
      // Form checks passed — execute through the store action (the gatekeeper).
      const result = sell(selectedSymbol, qty);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      setQuantity("");
      // full exit: the coin is no longer held, so the panel returns to Buy
      if (qty >= owned) setTradeSide("BUY");
      showToast(
        `Sold ${result.trade.quantity} ${shortName} @ ${money(result.trade.price)}`,
      );
      return;
    }

    if (total > trader.cash) {
      setError("Not enough cash for this order.");
      return;
    }
    // Form checks passed — execute through the store action (the gatekeeper).
    const result = buy(selectedSymbol, qty);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setQuantity("");
    showToast(
      `Bought ${result.trade.quantity} ${shortName} @ ${money(result.trade.price)}`,
    );
  };

  return (
    <div>
      <div className="flex flex-col">
        {COINS.map((c) => (
          <button
            key={c.name}
            type="button"
            className={`${selectedSymbol === c.symbol ? "bg-blue-600 text-white" : "hover:bg-black/5 dark:hover:bg-white/10"}`}
            onClick={() => handleSelectCoin(c.symbol)}
          >
            {c.symbol}
          </button>
        ))}
      </div>

      <div
        className="mt-4 flex items-center gap-1"
        role="group"
        aria-label="Trade side"
      >
        <button
          type="button"
          aria-pressed={side === "BUY"}
          className={tabClass(side === "BUY")}
          onClick={() => handleSelectSide("BUY")}
        >
          Buy
        </button>
        <button
          type="button"
          aria-pressed={side === "SELL"}
          className={tabClass(side === "SELL")}
          disabled={owned === 0}
          onClick={() => handleSelectSide("SELL")}
        >
          Sell
        </button>
      </div>
      {owned === 0 && (
        <p className="mt-1 text-xs opacity-60">{`You don't own any ${shortName} yet.`}</p>
      )}

      <div className="flex items-center px-4 gap-2 mt-4">
        <label htmlFor="quantity" className="shrink-0">
          Quantity:{" "}
        </label>
        <input
          type="number"
          id="quantity"
          placeholder="Quantity"
          value={quantity}
          onChange={(e) => {
            setQuantity(e.target.value);
            setError(null);
          }}
          className="w-full min-w-0 focus:outline-none border border-black/15 dark:border-white/15 focus:border-blue-500 rounded px-2"
        />
        {side === "SELL" && (
          <button
            type="button"
            onClick={() => {
              setQuantity(String(owned));
              setError(null);
            }}
            className="shrink-0 rounded border border-black/15 px-2 text-sm dark:border-white/15"
          >
            Max
          </button>
        )}
      </div>

      <div>
        <p className={feedLive ? "" : "opacity-50"}>
          {price !== undefined ? money(price) : "Loading..."}
        </p>
        <p>fee (0.1%) {money(fee)}</p>
        <p>Total: {money(total)}</p>
        <p className="text-sm opacity-60">
          {side === "BUY"
            ? `Available: ${money(trader.cash)}`
            : `Available: ${owned} ${shortName}`}
        </p>
        {estRealizedPnL !== null && (
          <p className="text-sm opacity-60">
            {`Est. realized P&L: ${signedMoney(estRealizedPnL)}`}
          </p>
        )}
        {error && <p className="text-red-600 dark:text-red-400">{error}</p>}
        {!feedLive && (
          <p className="text-sm text-amber-600 dark:text-amber-400">
            Trading is paused — the price feed is down.
          </p>
        )}
        <button
          type="button"
          onClick={handleConfirm}
          disabled={confirmDisabled}
          className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {side === "BUY" ? "Confirm buy" : "Confirm sell"}
        </button>
        {emptyQuantity && price !== undefined && feedLive && (
          <p className="mt-1 text-xs opacity-60">Enter a quantity to continue.</p>
        )}
      </div>
    </div>
  );
}

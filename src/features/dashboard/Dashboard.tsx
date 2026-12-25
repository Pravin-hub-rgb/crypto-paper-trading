import { useState } from "react";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { useToastStore } from "../../store/useToastStore";
import { COINS } from "../../constants/coins";
import { feeFor, round2 } from "../../utils/trading";

export default function Dashboard() {
  const coins = COINS;
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const selectTraderById = useTradingStore((state) => state.selectTraderById);
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol);
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol);
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState<string | null>(null);
  const prices = useTradingStore((state) => state.prices);
  const buy = useTradingStore((state) => state.buy);
  const showToast = useToastStore((state) => state.show);

  const trader = activeTraderId ? selectTraderById(activeTraderId) : null;

  if (!trader) {
    return null;
  }

  const price = prices[selectedSymbol]?.price;
  const qty = Number(quantity);
  const orderValue = quantity !== "" && Number.isFinite(qty) && qty > 0 && price
    ? qty * price
    : 0;
  const fee = round2(feeFor(orderValue));
  const total = round2(orderValue + feeFor(orderValue));

  const handleConfirm = () => {
    // Frontend checks first — the store action enforces them again too (TR-8).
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
      `Bought ${result.trade.quantity} ${result.trade.symbol.replace("USDT", "")} @ ${result.trade.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    );
  };

  return (
    <main>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 ">
        <div className="md:col-span-2 border border-black/15 rounded-l dark:border-white/15">
          chart coming soon!
        </div>
        <div className="md:col-span-1 border border-black/15 rounded-l p-2 dark:border-white/15">
          <div className="flex flex-col">
            {coins.map((c) => (
              <button
                key={c.name}
                className={`${selectedSymbol === c.symbol ? "bg-blue-600 text-white" : "bg-black/5 dark:bg-white/10"}`}
                onClick={() => {
                  setSelectedSymbol(c.symbol);
                  setError(null);
                }}
              >
                {c.symbol}
              </button>
            ))}
          </div>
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
          </div>
          <div>
            <p>
              {price !== undefined
                ? price.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
                : "Loading..."}
            </p>
            <p>fee (0.1%) {fee.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            <p>Total: {total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            <p className="text-sm opacity-60">
              Available: {trader.cash.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            {error && <p className="text-red-600 dark:text-red-400">{error}</p>}
            <button
              onClick={handleConfirm}
              disabled={price === undefined}
              className="disabled:opacity-60"
            >
              confirm order
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

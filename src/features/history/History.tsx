import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { EmptyState } from "../../components/EmptyState";
import type { Trade } from "../../types/trading";

const card =
  "rounded-xl border border-black/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#12161F]";

const money = (n: number) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const signedMoney = (n: number) => `${n >= 0 ? "+" : "−"}${money(Math.abs(n))}`;

const shortName = (symbol: string) => symbol.replace("USDT", "");

export default function History() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const trades = useTradingStore((state) => state.trades);

  // HIST-1: this trader's own trades, newest first (filter copies, so sorting
  // the copy never reorders the store's array)
  const traderTrades = trades
    .filter((trade) => trade.traderId === activeTraderId)
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">History</h1>

      {traderTrades.length === 0 ? (
        /* EMP-2: a friendly message instead of an empty table */
        <EmptyState
          message="No trades yet — your buys and sells will show up here."
          action={{ label: "Make your first trade", to: "/" }}
        />
      ) : (
        <section aria-label="Trade history" className={card}>
          <h2 className="font-semibold">All trades</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-black/10 text-left opacity-60 dark:border-white/10">
                  <th className="py-2 pr-4 font-medium">Time</th>
                  <th className="py-2 pr-4 font-medium">Coin</th>
                  <th className="py-2 pr-4 font-medium">Side</th>
                  <th className="py-2 pr-4 font-medium">Price</th>
                  <th className="py-2 pr-4 font-medium">Quantity</th>
                  <th className="py-2 pr-4 font-medium">Fee</th>
                  <th className="py-2 font-medium">Realized P&L</th>
                </tr>
              </thead>
              <tbody>
                {traderTrades.map((trade) => (
                  <TradeRow key={trade.id} trade={trade} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function TradeRow({ trade }: { trade: Trade }) {
  const isBuy = trade.side === "BUY";

  return (
    <tr className="border-b border-black/5 last:border-0 dark:border-white/5">
      <td className="py-2 pr-4 whitespace-nowrap">
        {new Date(trade.timestamp).toLocaleString()}
      </td>
      <td className="py-2 pr-4 font-semibold">{shortName(trade.symbol)}</td>
      <td
        className={`py-2 pr-4 font-medium ${
          isBuy
            ? "text-green-600 dark:text-green-400"
            : "text-red-600 dark:text-red-400"
        }`}
      >
        {trade.side}
      </td>
      <td className="py-2 pr-4 tabular-nums">{money(trade.price)}</td>
      <td className="py-2 pr-4 tabular-nums">{trade.quantity}</td>
      <td className="py-2 pr-4 tabular-nums">{money(trade.fee)}</td>
      <td className="py-2 tabular-nums">
        {/* HIST-1: realized P&L exists on sells only; buys show "--" */}
        {isBuy ? <span className="opacity-50">--</span> : signedMoney(trade.realizedPnL ?? 0)}
      </td>
    </tr>
  );
}

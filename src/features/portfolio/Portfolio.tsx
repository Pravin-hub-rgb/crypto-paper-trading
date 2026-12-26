import { Link } from "react-router";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { usePortfolio, type PortfolioStats, type PositionRow } from "../../hooks/usePortfolio";
import { EmptyState } from "../../components/EmptyState";
import type { Trade } from "../../types/trading";

const card =
  "rounded-xl border border-black/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#12161F]";

const money = (n: number) =>
  n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const signedMoney = (n: number) => `${n >= 0 ? "+" : "−"}${money(Math.abs(n))}`;

const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}%`;

const pnlColour = (n: number) =>
  n > 0
    ? "text-green-600 dark:text-green-400"
    : n < 0
      ? "text-red-600 dark:text-red-400"
      : "opacity-70";

const shortName = (symbol: string) => symbol.replace("USDT", "");

/** RES-1: the tooltip that marks any number frozen by a dead feed. */
const STALE_TITLE = "Stale price — the feed is down";

type SummaryItem = {
  label: string;
  value: string;
  tone?: string;
  hint?: string;
  /** derived from live prices — greyed when the feed is down */
  live?: boolean;
};

function summaryItems(p: PortfolioStats): SummaryItem[] {
  return [
    { label: "Cash", value: money(p.cash) },
    { label: "Total equity", value: money(p.equity), live: true },
    {
      label: "Total P&L",
      value: signedMoney(p.totalPnl),
      tone: pnlColour(p.totalPnl),
      live: true,
    },
    {
      label: "Return",
      value: pct(p.returnPct),
      tone: pnlColour(p.returnPct),
      live: true,
    },
    {
      label: "Win rate",
      value: p.winRate === null ? "—" : `${p.winRate.toFixed(1)}%`,
      hint: p.winRate === null ? "No sells yet" : undefined,
    },
    { label: "Open positions", value: String(p.openPositions) },
  ];
}

export default function Portfolio() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const trader = useTradingStore((state) =>
    activeTraderId ? state.traders[activeTraderId] : undefined,
  );
  const dismissWelcome = useTradingStore((state) => state.dismissWelcome);
  // RES-1: numbers built from live prices must never look live while the feed is down
  const feedLive = useTradingStore((state) => state.connectionStatus === "live");
  const p = usePortfolio(activeTraderId);

  const showWelcome = Boolean(trader && !trader.settings.welcomeDismissed);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Portfolio</h1>

      {/* EMP-4: first visit only — dismissed once, never returns */}
      {showWelcome && activeTraderId && (
        <WelcomeNote onDismiss={() => dismissWelcome(activeTraderId)} />
      )}

      {!p ? (
        /* EMP-1: brand new account, no trades yet */
        <EmptyState
          message="No trades yet. Pick a coin and make your first buy."
          action={{ label: "Make your first trade", to: "/" }}
        />
      ) : (
        <>
          {/* PORT-1: summary */}
          <section
            aria-label="Portfolio summary"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
          >
            {summaryItems(p).map((item) => {
              const stale = !feedLive && item.live === true;
              return (
                <div
                  key={item.label}
                  className={card}
                  title={stale ? STALE_TITLE : undefined}
                >
                  <p className="text-xs uppercase opacity-60">{item.label}</p>
                  <p
                    className={`mt-1 text-lg font-semibold tabular-nums ${item.tone ?? ""} ${stale ? "opacity-50" : ""}`}
                  >
                    {item.value}
                  </p>
                  {item.hint && <p className="mt-0.5 text-xs opacity-60">{item.hint}</p>}
                </div>
              );
            })}
          </section>

          {/* PORT-2: open positions */}
          <section aria-label="Open positions" className={card}>
            <h2 className="font-semibold">Open positions</h2>
            {p.positions.length === 0 ? (
              <p className="mt-2 text-sm opacity-70">No open positions.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-black/10 text-left opacity-60 dark:border-white/10">
                      <th className="py-2 pr-4 font-medium">Coin</th>
                      <th className="py-2 pr-4 font-medium">Quantity</th>
                      <th className="py-2 pr-4 font-medium">Avg entry</th>
                      <th className="py-2 pr-4 font-medium">Current price</th>
                      <th className="py-2 pr-4 font-medium">Value</th>
                      <th className="py-2 pr-4 font-medium">Unrealized P&L</th>
                      <th className="py-2 pr-4 font-medium">P&L %</th>
                      <th className="py-2 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.positions.map((row) => (
                      <PositionCells key={row.symbol} row={row} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* PORT-3: best / worst trade */}
          <section
            aria-label="Best and worst trades"
            className="grid gap-3 sm:grid-cols-2"
          >
            <div className={card}>
              <h2 className="font-semibold">Best trade</h2>
              <TradeSummary trade={p.bestTrade} empty="No closed trades yet." best />
            </div>
            <div className={card}>
              <h2 className="font-semibold">Worst trade</h2>
              <TradeSummary trade={p.worstTrade} empty="No closed trades yet." />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function WelcomeNote({ onDismiss }: { onDismiss: () => void }) {
  return (
    <section aria-label="Welcome" className={`${card} ring-1 ring-blue-500/30`}>
      <h2 className="font-semibold">Welcome to paper trading</h2>
      <p className="mt-1 text-sm opacity-70">
        All the money here is fake. Buy a coin from the Dashboard, then sell it
        from your Portfolio to close a position. You can reset all demo data
        from Settings whenever you want a fresh start.
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      >
        Got it
      </button>
    </section>
  );
}

function PositionCells({ row }: { row: PositionRow }) {
  const pending = row.currentPrice === null;
  // RES-1: price-derived cells go grey while the feed is down
  const feedLive = useTradingStore((state) => state.connectionStatus === "live");
  const setSelectedSymbol = useTradingStore((state) => state.setSelectedSymbol);
  const setTradeSide = useTradingStore((state) => state.setTradeSide);

  const stale = !pending && !feedLive;
  const liveClass = stale ? "opacity-50" : "";

  return (
    <tr
      className="border-b border-black/5 last:border-0 dark:border-white/5"
      title={stale ? STALE_TITLE : undefined}
    >
      <td className="py-2 pr-4 font-semibold">{shortName(row.symbol)}</td>
      <td className="py-2 pr-4 tabular-nums">{row.quantity}</td>
      <td className="py-2 pr-4 tabular-nums">{money(row.avgEntry)}</td>
      <td className={`py-2 pr-4 tabular-nums ${pending ? "opacity-50" : liveClass}`}>
        {pending ? <span className="opacity-50">—</span> : money(row.currentPrice!)}
      </td>
      <td className={`py-2 pr-4 tabular-nums ${pending ? "opacity-50" : liveClass}`}>
        {pending ? <span className="opacity-50">—</span> : money(row.value!)}
      </td>
      <td
        className={`py-2 pr-4 tabular-nums ${pending ? "opacity-50" : `${liveClass} ${pnlColour(row.unrealizedPnl!)}`}`}
      >
        {pending ? "—" : signedMoney(row.unrealizedPnl!)}
      </td>
      <td
        className={`py-2 pr-4 tabular-nums ${pending ? "opacity-50" : `${liveClass} ${pnlColour(row.unrealizedPnlPct!)}`}`}
      >
        {pending ? "—" : pct(row.unrealizedPnlPct!)}
      </td>
      <td className="py-2">
        {/* TR-9: picks the coin and opens the Sell side of the trade panel */}
        <Link
          to="/"
          aria-label={`Sell ${shortName(row.symbol)}`}
          onClick={() => {
            setSelectedSymbol(row.symbol);
            setTradeSide("SELL");
          }}
          className="inline-block rounded-md bg-black/5 px-2.5 py-1 text-xs font-medium transition hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:bg-white/10 dark:hover:bg-white/15"
        >
          Sell
        </Link>
      </td>
    </tr>
  );
}

function TradeSummary({
  trade,
  empty,
  best = false,
}: {
  trade: Trade | null;
  empty: string;
  best?: boolean;
}) {
  if (!trade) {
    return <p className="mt-2 text-sm opacity-70">{empty}</p>;
  }

  const pnl = trade.realizedPnL ?? 0;
  const date = new Date(trade.timestamp).toLocaleDateString();

  return (
    <div className="mt-2">
      <p className={`text-2xl font-semibold tabular-nums ${pnlColour(pnl)}`}>
        {signedMoney(pnl)}
      </p>
      <p className="mt-1 text-sm">
        {shortName(trade.symbol)} · {trade.side.toLowerCase()} {trade.quantity} @{" "}
        {money(trade.price)}
      </p>
      <p className="text-xs opacity-60">
        {date} · realized P&L
        {best ? " (highest)" : " (lowest)"}
      </p>
    </div>
  );
}

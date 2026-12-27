import { useState } from "react";
import ChartPanel from "../../components/ChartPanel";
import ErrorBoundary from "../../components/ErrorBoundary";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { TradePanel } from "./TradePanel";
import Watchlist from "./Watchlist";
import Alerts from "./Alerts";
import Leaderboard from "./Leaderboard";

// The side column shows one panel at a time: the trade form (with the trade
// list), the watchlist, or the alerts. Only the active one is rendered.
type SideTab = "trade" | "watchlist" | "alerts";

const SIDE_TABS: { key: SideTab; label: string }[] = [
  { key: "trade", label: "Trade" },
  { key: "watchlist", label: "Watchlist" },
  { key: "alerts", label: "Alerts" },
];

export default function Dashboard() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const selectTraderById = useTradingStore((state) => state.selectTraderById);
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol);
  const trader = activeTraderId ? selectTraderById(activeTraderId) : null;
  const [tab, setTab] = useState<SideTab>("trade");

  if (!trader) {
    return null;
  }

  return (
    <main>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 ">
        {/* h-[80vh]: the chart column takes ~80% of the viewport height, so
            there is no dead space below the chart */}
        <div className="md:col-span-2 border border-black/15 rounded-l h-[80vh] flex flex-col dark:border-white/15">
          <ErrorBoundary>
            <ChartPanel symbol={selectedSymbol} />
          </ErrorBoundary>
        </div>
        <div className="md:col-span-1 border border-black/15 rounded-l p-2 dark:border-white/15">
          <div
            className="flex gap-1"
            role="group"
            aria-label="Dashboard side panels"
          >
            {SIDE_TABS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={tab === key}
                onClick={() => setTab(key)}
                className={
                  tab === key
                    ? "rounded bg-black/10 px-2 py-1 text-sm font-medium text-gray-900 dark:bg-white/20 dark:text-white"
                    : "rounded px-2 py-1 text-sm font-medium text-gray-600 hover:bg-black/5 dark:text-gray-300 dark:hover:bg-white/10"
                }
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "trade" && <TradePanel />}
          {tab === "watchlist" && <Watchlist />}
          {tab === "alerts" && <Alerts />}
        </div>
      </div>
      {/* full-width below the grid (five columns need the room, A8) */}
      <Leaderboard />
    </main>
  );
}

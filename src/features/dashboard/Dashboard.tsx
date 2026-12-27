import ChartPanel from "../../components/ChartPanel";
import ErrorBoundary from "../../components/ErrorBoundary";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { TradePanel } from "./TradePanel";
import Watchlist from "./Watchlist";
import Alerts from "./Alerts";
import Leaderboard from "./Leaderboard";

export default function Dashboard() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const selectTraderById = useTradingStore((state) => state.selectTraderById);
  const selectedSymbol = useTradingStore((state) => state.selectedSymbol);
  const trader = activeTraderId ? selectTraderById(activeTraderId) : null;

  if (!trader) {
    return null;
  }

  return (
    <main>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 ">
        <div className="md:col-span-2 border border-black/15 rounded-l dark:border-white/15">
          <ErrorBoundary>
            <ChartPanel symbol={selectedSymbol} />
          </ErrorBoundary>
        </div>
        <div className="md:col-span-1 border border-black/15 rounded-l p-2 dark:border-white/15">
          <TradePanel />
          <Watchlist />
          <Alerts />
        </div>
      </div>
      {/* full-width below the grid — five columns need the room (A8) */}
      <Leaderboard />
    </main>
  );
}

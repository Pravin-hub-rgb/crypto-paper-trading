import { useRef } from "react";
import { Routes, Route } from "react-router";
import Layout from "./components/Layout";
import Login from "./features/auth/Login";
import Dashboard from "./features/dashboard/Dashboard";
import Portfolio from "./features/portfolio/Portfolio";
import History from "./features/history/History";
import Settings from "./features/settings/Settings";
import { useBinanceWebSocket } from "./hooks/useBinanceWebSocket";
import { useConnectionMonitor } from "./hooks/useConnectionMonitor";
import { usePageVisible } from "./hooks/usePageVisible";
import { usePriceAlerts } from "./hooks/usePriceAlerts";
import { useApplySettings } from "./hooks/useApplySettings";
import { useTradingStore } from "./store/useTradingStore";
import { COINS } from "./constants/coins";
import Signup from "./features/auth/Signup";
import { ProtectedRoute } from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";

const symbols = COINS.map((c) => c.symbol)

function App() {
  const { reconnect } = useBinanceWebSocket(symbols);
  useConnectionMonitor(reconnect);
  usePriceAlerts(); // TR-15: alerts fire on every page, not just the Dashboard
  useApplySettings(); // TR-17: theme class + default coin (SET-1/SET-2)
  const updatingTimerRef = useRef<number | null>(null);

  // RES-4: a hidden tab returning checks the feed (reconnects if it is not
  // live) and shows a brief "Updating…" while things catch up
  usePageVisible(() => {
    const { connectionStatus, setFeedUpdating } = useTradingStore.getState();
    setFeedUpdating(true);
    if (connectionStatus !== "live") reconnect();
    if (updatingTimerRef.current !== null) {
      window.clearTimeout(updatingTimerRef.current);
    }
    updatingTimerRef.current = window.setTimeout(() => {
      useTradingStore.getState().setFeedUpdating(false);
    }, 1500);
  });

  return (
    <ErrorBoundary message="This page hit an unexpected error and couldn't load.">
      <Routes>
        <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/history" element={<History />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}

export default App;
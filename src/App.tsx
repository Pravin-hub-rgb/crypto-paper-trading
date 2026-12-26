import { Routes, Route } from "react-router";
import "./App.css";
import Layout from "./components/Layout";
import Login from "./features/auth/Login";
import Dashboard from "./features/dashboard/Dashboard";
import Portfolio from "./features/portfolio/Portfolio";
import History from "./features/history/History";
import Settings from "./features/settings/Settings";
import { useBinanceWebSocket } from "./hooks/useBinanceWebSocket";
import { useConnectionMonitor } from "./hooks/useConnectionMonitor";
import { COINS } from "./constants/coins";
import Signup from "./features/auth/Signup";
import { ProtectedRoute } from "./components/ProtectedRoute";

const symbols = COINS.map((c) => c.symbol)

function App() {
  const { reconnect } = useBinanceWebSocket(symbols);
  useConnectionMonitor(reconnect);
  return (
    <>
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
    </>
  );
}

export default App;
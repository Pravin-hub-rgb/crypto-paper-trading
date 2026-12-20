import { Routes, Route } from "react-router";
import "./App.css";
import Layout from "./components/Layout";
import Login from "./features/login/Login";
import Dashboard from "./features/dashboard/Dashboard";
import { useBinanceWebSocket } from "./hooks/useBinanceWebSocket";
import { COINS } from "./constants/coins";

const symbols = COINS.map((c) => c.symbol)

function App() {
  useBinanceWebSocket(symbols);
  return (
    <>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="/login" element={<Login />} />
      </Route>
    </Routes>
    </>
  );
}

export default App;
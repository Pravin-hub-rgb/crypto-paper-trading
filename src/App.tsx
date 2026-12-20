import { Routes, Route } from "react-router";
import "./App.css";
import Layout from "./components/Layout";
import Login from "./features/login/Login";
import Dashboard from "./features/dashboard/Dashboard";
import { useEffect } from "react";
import { useBinanceWebSocket } from "./hooks/useBinanceWebSocket";

function App() {
  useBinanceWebSocket(["btcusdt"]);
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
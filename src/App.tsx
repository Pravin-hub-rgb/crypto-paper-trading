import { Routes, Route } from "react-router";
import "./App.css";
import Layout from "./components/Layout";
import Login from "./features/login/Login";
import Dashboard from "./features/dashboard/Dashboard";

function App() {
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
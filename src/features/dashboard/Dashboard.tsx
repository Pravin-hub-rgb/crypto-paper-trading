import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";

export default function Dashboard() {
  const navigate = useNavigate();
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const logout = useAuthStore((state) => state.logout);
  const selectTraderById = useTradingStore((state) => state.selectTraderById);

  useEffect(() => {
    if (!activeTraderId) {
      navigate("/login");
    }
  }, [activeTraderId, navigate]);

  const trader = activeTraderId ? selectTraderById(activeTraderId) : null;

  if (!trader) {
    return null;
  }

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <main>
      <h1>Hello, {trader.nickname}</h1>
      <button onClick={handleLogout}>Logout</button>
    </main>
  );
}

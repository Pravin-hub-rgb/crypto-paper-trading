import { useTradingStore } from "../../store/useTradingStore";

export default function TradersPage() {
  const traders = useTradingStore((state) => state.traders);
  const addTrader = useTradingStore((state) => state.addTrader);
  return (
    <div>
      <h1>Traders</h1>
      {Object.values(traders).map((trader, i) => (
        <div key={i}>
          {i + 1} {trader.nickname}, {trader.cash}
        </div>
      ))}
      <button onClick={addTrader}>Add Trader </button>
    </div>
  );
}
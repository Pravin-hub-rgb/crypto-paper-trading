import { useState } from "react";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { EmptyState } from "../../components/EmptyState";
import { COINS } from "../../constants/coins";
import type { Alert, AlertDirection, Symbol } from "../../types/trading";

const shortName = (symbol: string) => symbol.replace("USDT", "");

const formatTarget = (target: number) =>
  target.toLocaleString(undefined, { maximumFractionDigits: 4 });

/**
 * TR-15 screen: the active trader's price alerts — create, pause/resume,
 * delete. The watcher that fires them lives in usePriceAlerts; the rules live
 * in the store. The form only helps the user — the store validates again.
 */
export default function Alerts() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const alerts = useTradingStore((state) => state.alerts);
  const addAlert = useTradingStore((state) => state.addAlert);
  const setAlertEnabled = useTradingStore((state) => state.setAlertEnabled);
  const deleteAlert = useTradingStore((state) => state.deleteAlert);

  const [adding, setAdding] = useState(false);
  const [symbol, setSymbol] = useState<Symbol>("BTCUSDT");
  const [target, setTarget] = useState("");
  const [direction, setDirection] = useState<AlertDirection>("ABOVE");
  const [error, setError] = useState<string | null>(null);

  // flat store like trades → filter to the signed-in trader here
  const mine = alerts.filter((a) => a.traderId === activeTraderId);

  const handleCreate = () => {
    const value = Number(target);
    if (target === "" || !Number.isFinite(value) || value <= 0) {
      setError("Target must be a positive price.");
      return;
    }
    const result = addAlert({ symbol, target: value, direction });
    if (!result.ok) {
      setError(result.error); // the store's own message (e.g. logged out)
      return;
    }
    // reset and close — ready for the next one
    setError(null);
    setTarget("");
    setAdding(false);
  };

  return (
    <section
      aria-label="Alerts"
      className="mt-4 border-t border-black/10 pt-4 dark:border-white/10"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">ALERTS</h2>
        <button
          type="button"
          aria-expanded={adding}
          onClick={() => {
            setAdding((open) => !open);
            setError(null);
          }}
          className="rounded border border-black/15 px-2 py-0.5 text-xs font-medium dark:border-white/15"
        >
          {adding ? "Close form" : "+ Add alert"}
        </button>
      </div>

      {adding && (
        <div className="mt-2 rounded border border-black/10 p-2 dark:border-white/10">
          <label className="block text-xs opacity-60" htmlFor="alert-coin">
            Coin
          </label>
          <select
            id="alert-coin"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value as Symbol)}
            className="w-full rounded border border-black/15 px-2 py-1 text-sm dark:border-white/15"
          >
            {COINS.map((coin) => (
              <option key={coin.symbol} value={coin.symbol}>
                {shortName(coin.symbol)}
              </option>
            ))}
          </select>

          <label className="mt-2 block text-xs opacity-60" htmlFor="alert-target">
            Target price
          </label>
          <input
            id="alert-target"
            type="number"
            placeholder="e.g. 70000"
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              setError(null);
            }}
            className="w-full rounded border border-black/15 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none dark:border-white/15"
          />

          <div className="mt-2 flex gap-1" role="group" aria-label="Direction">
            {(["ABOVE", "BELOW"] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                aria-pressed={direction === dir}
                onClick={() => setDirection(dir)}
                className={`rounded-md px-3 py-1 text-sm font-medium ${
                  direction === dir
                    ? "bg-blue-600 text-white"
                    : "bg-black/5 dark:bg-white/10"
                }`}
              >
                {dir === "ABOVE" ? "Above" : "Below"}
              </button>
            ))}
          </div>

          {error && (
            <p className="mt-1 text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          <button
            type="button"
            onClick={handleCreate}
            className="mt-2 w-full rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-500"
          >
            Create alert
          </button>
        </div>
      )}

      {mine.length === 0 && !adding ? (
        <EmptyState
          message="No price alerts yet."
          action={{ label: "New alert", onClick: () => setAdding(true) }}
        />
      ) : (
        <ul className="mt-2 space-y-1">
          {mine.map((alert) => (
            <AlertRow
              key={alert.id}
              alert={alert}
              onToggle={() => setAlertEnabled(alert.id, !alert.enabled)}
              onDelete={() => deleteAlert(alert.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function AlertRow({
  alert,
  onToggle,
  onDelete,
}: {
  alert: Alert;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const name = shortName(alert.symbol);
  // aria-labels carry the alert's identity so tests (and screen readers)
  // can tell several rows apart
  const label = `${name} ${
    alert.direction === "ABOVE" ? "above" : "below"
  } ${formatTarget(alert.target)}`;

  return (
    <li className="flex items-center gap-1 text-sm">
      <span className="flex-1">
        <span className="font-medium">{name}</span>{" "}
        {alert.direction === "ABOVE" ? "≥" : "≤"} {formatTarget(alert.target)}
        {/* enabled: false = paused OR already fired — one flag, so one "off" */}
        {!alert.enabled && <span className="ml-1 text-xs opacity-50">off</span>}
      </span>
      <button
        type="button"
        aria-label={`${alert.enabled ? "Pause" : "Resume"} ${label}`}
        onClick={onToggle}
        className="rounded border border-black/15 px-1.5 py-0.5 text-xs hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
      >
        {alert.enabled ? "Pause" : "Resume"}
      </button>
      <button
        type="button"
        aria-label={`Delete ${label}`}
        onClick={onDelete}
        className="rounded px-1.5 py-0.5 text-xs opacity-60 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
      >
        ✕
      </button>
    </li>
  );
}

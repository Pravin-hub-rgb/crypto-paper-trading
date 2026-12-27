import { useState } from "react";
import { useAuthStore } from "../../store/useAuthStore";
import { useTradingStore } from "../../store/useTradingStore";
import { COINS } from "../../constants/coins";
import type { Symbol, Theme } from "../../types/trading";

const card =
  "rounded-xl border border-black/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#12161F]";

const segmented = (active: boolean) =>
  `rounded-md px-3 py-1 text-sm font-medium ${
    active ? "bg-blue-600 text-white" : "bg-black/5 dark:bg-white/10"
  }`;

const shortName = (symbol: string) => symbol.replace("USDT", "");

type NickStatus = { ok: boolean; message: string };

/**
 * TR-17 screen (SET-1…SET-4, AUTH-6): theme, default coin, alert sound and
 * the nickname change. The rules live in the store (updateSettings /
 * changeNickname) — this page only collects input and shows the result.
 * Reset account / clear data arrive with TR-18.
 */
export default function Settings() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const trader = useTradingStore((state) =>
    activeTraderId ? state.traders[activeTraderId] : undefined,
  );
  const updateSettings = useTradingStore((state) => state.updateSettings);
  const changeNickname = useTradingStore((state) => state.changeNickname);

  const [nickname, setNickname] = useState(trader?.nickname ?? "");
  const [nickStatus, setNickStatus] = useState<NickStatus | null>(null);

  if (!trader || !activeTraderId) return null; // logged out: nothing to show

  const saveNickname = () => {
    const result = changeNickname(activeTraderId, nickname);
    if (!result.ok) {
      setNickStatus({ ok: false, message: result.error });
      return;
    }
    setNickname(nickname.trim()); // show what was actually stored
    setNickStatus({ ok: true, message: "Nickname saved." });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Settings</h1>

      {/* SET-1: dark (default) or light, remembered per trader */}
      <section aria-label="Appearance" className={card}>
        <h2 className="font-semibold">Theme</h2>
        <p className="mt-1 text-sm opacity-70">
          Dark is the default. Your choice is remembered on this account.
        </p>
        <div className="mt-3 flex gap-1" role="group" aria-label="Theme">
          {(["dark", "light"] as const).map((value: Theme) => (
            <button
              key={value}
              type="button"
              aria-pressed={trader.settings.theme === value}
              onClick={() => updateSettings(activeTraderId, { theme: value })}
              className={segmented(trader.settings.theme === value)}
            >
              {value === "dark" ? "Dark" : "Light"}
            </button>
          ))}
        </div>
      </section>

      {/* SET-2 + SET-3 */}
      <section aria-label="Preferences" className={card}>
        <h2 className="font-semibold">Preferences</h2>

        <label className="mt-3 block text-xs opacity-60" htmlFor="default-coin">
          Default coin
        </label>
        <select
          id="default-coin"
          value={trader.settings.defaultSymbol}
          onChange={(e) =>
            updateSettings(activeTraderId, {
              defaultSymbol: e.target.value as Symbol,
            })
          }
          className="mt-1 w-full rounded border border-black/15 px-2 py-1 text-sm dark:border-white/15"
        >
          {COINS.map((coin) => (
            <option key={coin.symbol} value={coin.symbol}>
              {shortName(coin.symbol)}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs opacity-60">
          The coin the dashboard opens on.
        </p>

        <p className="mt-4 text-xs opacity-60">Alert sound</p>
        <div className="mt-1 flex gap-1" role="group" aria-label="Alert sound">
          {[true, false].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={trader.settings.alertSound === value}
              onClick={() =>
                updateSettings(activeTraderId, { alertSound: value })
              }
              className={segmented(trader.settings.alertSound === value)}
            >
              {value ? "On" : "Off"}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs opacity-60">
          A short beep when a price alert fires.
        </p>
      </section>

      {/* SET-4 / AUTH-6: nickname changes, username never does */}
      <section aria-label="Profile" className={card}>
        <h2 className="font-semibold">Nickname</h2>
        <p className="mt-1 text-sm opacity-70">
          Username: <span className="font-mono">{trader.username}</span> — fixed,
          and there is no password reset.
        </p>

        <label className="mt-3 block text-xs opacity-60" htmlFor="nickname">
          Nickname
        </label>
        <input
          id="nickname"
          value={nickname}
          onChange={(e) => {
            setNickname(e.target.value);
            setNickStatus(null);
          }}
          className="mt-1 w-full rounded border border-black/15 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none dark:border-white/15"
        />
        {nickStatus && (
          <p
            className={`mt-1 text-sm ${
              nickStatus.ok
                ? "text-green-600 dark:text-green-400"
                : "text-red-600 dark:text-red-400"
            }`}
          >
            {nickStatus.message}
          </p>
        )}
        <button
          type="button"
          onClick={saveNickname}
          className="mt-2 rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        >
          Save nickname
        </button>
      </section>
    </div>
  );
}

import { useAuthStore } from "../../store/useAuthStore";
import { useLeaderboard } from "../../hooks/useLeaderboard";

// same formatting as the Portfolio page — the numbers must look like one app
const pct = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)}%`;

const pnlColour = (n: number) =>
  n > 0
    ? "text-green-600 dark:text-green-400"
    : n < 0
      ? "text-red-600 dark:text-red-400"
      : "opacity-70";

/**
 * TR-16 screen (LB-1…LB-5): the all-time top 10 on the dashboard, a traders-
 * joined counter, and the signed-in trader's own rank line below the list —
 * or the "first trade" nudge when unranked. Nicknames only, never usernames.
 */
export default function Leaderboard() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const { rows, total } = useLeaderboard();

  const top = rows.slice(0, 10); // LB-1: the board shows ten, no more
  const yours = rows.find((row) => row.traderId === activeTraderId); // LB-3

  return (
    <section
      aria-label="Leaderboard"
      className="mt-6 border border-black/15 rounded p-4 dark:border-white/15"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">LEADERBOARD</h2>
        {/* LB-2: everyone who joined, ranked or not */}
        <span className="text-xs opacity-60">
          {total} trader{total === 1 ? "" : "s"} joined
        </span>
      </div>

      {top.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="text-left text-xs opacity-60">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Rank
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Nickname
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Return
                </th>
                <th scope="col" className="py-2 pr-4 font-medium">
                  Win rate
                </th>
                <th scope="col" className="py-2 font-medium">
                  Resets
                </th>
              </tr>
            </thead>
            <tbody>
              {top.map((row) => (
                <tr
                  key={row.traderId}
                  className="border-t border-black/10 dark:border-white/10"
                >
                  <td className="py-1.5 pr-4 tabular-nums">{row.rank}</td>
                  <td className="py-1.5 pr-4 font-medium">{row.nickname}</td>
                  <td
                    className={`py-1.5 pr-4 tabular-nums ${pnlColour(row.returnPct)}`}
                  >
                    {pct(row.returnPct)}
                  </td>
                  <td className="py-1.5 pr-4 tabular-nums">
                    {row.winRate === null ? "—" : `${row.winRate.toFixed(1)}%`}
                  </td>
                  <td className="py-1.5 tabular-nums">{row.resetCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* LB-3 always below the list; LB-4 replaces it for a fresh account.
          Plain text on purpose: one node, trivially assertable and readable */}
      <p className="mt-3 text-sm">
        {yours
          ? `Your rank: #${yours.rank} · ${yours.nickname} · ${pct(yours.returnPct)}`
          : "Make your first trade to get ranked"}
      </p>
    </section>
  );
}

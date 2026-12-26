import { useTradingStore } from "../store/useTradingStore";
import type { ConnectionStatus } from "../store/useTradingStore";

const MESSAGES: Record<Exclude<ConnectionStatus, "live">, string> = {
  connecting: "Connecting to the price feed…",
  reconnecting: "Connection lost, trying to reconnect",
  offline: "You're offline — prices are paused until the network returns",
};

/**
 * RES-1: a clear banner whenever the feed is not live, so prices on the page
 * can never be mistaken for live data. Hidden while the feed is healthy.
 */
export default function ConnectionBanner() {
  const status = useTradingStore((state) => state.connectionStatus);
  const updating = useTradingStore((state) => state.feedUpdating);

  // RES-4: a returning tab announces the catch-up, even if the feed is healthy
  if (updating) return <Banner text="Updating…" />;

  if (status === "live") return null;

  return <Banner text={MESSAGES[status]} />;
}

function Banner({ text }: { text: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-center text-sm font-medium text-amber-700 dark:text-amber-400"
    >
      <span
        aria-hidden="true"
        className="inline-block h-2 w-2 shrink-0 animate-pulse rounded-full bg-current"
      />
      {text}
    </div>
  );
}

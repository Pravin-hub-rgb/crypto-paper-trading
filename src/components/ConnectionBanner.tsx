import { useEffect, useState } from "react";
import { useTradingStore } from "../store/useTradingStore";
import type { ConnectionStatus } from "../store/useTradingStore";

const MESSAGES: Record<Exclude<ConnectionStatus, "live">, string> = {
  connecting: "Connecting to the price feed…",
  reconnecting: "Connection lost, trying to reconnect",
  offline: "You're offline — prices are paused until the network returns",
};

/**
 * TR-19: how long a non-live feed may speak before we admit it is probably
 * not a blip. Long enough to ride out a normal reconnect (backoff starts at
 * 1s), short enough that a blocked user is not left guessing.
 */
const OUTAGE_NOTICE_MS = 10_000;

const BLOCKED_MESSAGE =
  "Can't reach the price feed — it may be blocked in your network or region. We keep retrying; prices and trading stay paused.";

/**
 * RES-1: a clear banner whenever the feed is not live, so prices on the page
 * can never be mistaken for live data. Hidden while the feed is healthy.
 * TR-19: a sustained outage escalates to the friendly "may be blocked"
 * wording — a browser with no network (offline) keeps its own message, since
 * that one has an obvious cause the user can fix.
 */
export default function ConnectionBanner() {
  const status = useTradingStore((state) => state.connectionStatus);
  const updating = useTradingStore((state) => state.feedUpdating);
  const [sustained, setSustained] = useState(false);

  // reset the escalation when the status changes — adjusted during render on
  // purpose (React's previous-renders pattern); setState in an effect would
  // cascade an extra render for every status flip
  const [trackedStatus, setTrackedStatus] = useState(status);
  if (trackedStatus !== status) {
    setTrackedStatus(status);
    setSustained(false);
  }

  useEffect(() => {
    if (status === "live") return;
    const timer = setTimeout(() => setSustained(true), OUTAGE_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [status]);

  // RES-4: a returning tab announces the catch-up, even if the feed is healthy
  if (updating) return <Banner text="Updating…" />;

  if (status === "live") return null;

  if (sustained && status !== "offline") {
    return <Banner text={BLOCKED_MESSAGE} />;
  }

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

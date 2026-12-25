import { useEffect } from "react";
import { useToastStore } from "../store/useToastStore";

/**
 * Reusable toast — first use: TR-8 buy confirmation; TR-9+ reuse.
 * Auto-dismisses after 4 seconds, or immediately via the dismiss button.
 */
export function Toast() {
  const message = useToastStore((state) => state.message);
  const hide = useToastStore((state) => state.hide);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(hide, 4000);
    return () => clearTimeout(timer);
  }, [message, hide]);

  if (!message) return null;

  return (
    <div
      role="status"
      className="fixed top-4 right-4 z-50 flex items-center gap-3 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={hide}
        aria-label="Dismiss"
        className="opacity-70 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        ✕
      </button>
    </div>
  );
}

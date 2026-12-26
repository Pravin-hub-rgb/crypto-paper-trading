import { useEffect, useRef } from "react";

/**
 * Calls `onVisible` every time a hidden tab becomes visible again (RES-4).
 *
 * The callback lives in a ref, so callers may pass an inline function (or one
 * with changing deps) without re-subscribing the listener each render.
 */
export function usePageVisible(onVisible: () => void) {
  const callbackRef = useRef(onVisible);
  useEffect(() => {
    callbackRef.current = onVisible;
  }, [onVisible]);

  useEffect(() => {
    // only a real hidden → visible transition counts (RES-4)
    let wasHidden = document.visibilityState === "hidden";
    const handler = () => {
      if (document.visibilityState === "hidden") {
        wasHidden = true;
        return;
      }
      if (wasHidden) {
        wasHidden = false;
        callbackRef.current();
      }
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, []);
}

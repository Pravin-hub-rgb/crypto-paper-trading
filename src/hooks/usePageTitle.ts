import { useEffect } from "react";

const SUFFIX = "Crypto Paper Trading";

/**
 * TR-19 (NFR-3): every page names itself in the browser tab, so a keyboard
 * or screen-reader user always knows where they are. Titles are plain
 * strings set through the DOM — no document.title writes anywhere else.
 */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · ${SUFFIX}`;
  }, [title]);
}

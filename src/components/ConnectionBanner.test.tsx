import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ConnectionBanner from "./ConnectionBanner";
import { useTradingStore } from "../store/useTradingStore";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

beforeEach(() => {
  useTradingStore.setState({ connectionStatus: "live", feedUpdating: false });
});

describe("ConnectionBanner (TR-11, RES-1)", () => {
  it("renders nothing while the feed is live", () => {
    render(<ConnectionBanner />);

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows the reconnecting message when the feed drops", () => {
    useTradingStore.setState({ connectionStatus: "reconnecting" });
    render(<ConnectionBanner />);

    expect(screen.getByRole("status").textContent).toContain(
      "Connection lost, trying to reconnect",
    );
  });

  it("shows the offline message when the browser has no network", () => {
    useTradingStore.setState({ connectionStatus: "offline" });
    render(<ConnectionBanner />);

    expect(screen.getByRole("status").textContent).toContain("offline");
  });

  it("announces itself politely for screen readers", () => {
    useTradingStore.setState({ connectionStatus: "reconnecting" });
    render(<ConnectionBanner />);

    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
  });

  it("shows a brief Updating… while a returning tab catches up (RES-4)", () => {
    useTradingStore.setState({ connectionStatus: "live", feedUpdating: true });
    render(<ConnectionBanner />);

    expect(screen.getByRole("status").textContent).toContain("Updating…");
  });
});

describe("ConnectionBanner (TR-19, blocked regions)", () => {
  it("escalates to the friendly wording after a sustained outage", () => {
    vi.useFakeTimers();
    useTradingStore.setState({ connectionStatus: "reconnecting" });
    render(<ConnectionBanner />);

    // first retries speak the normal blip wording
    expect(screen.getByRole("status").textContent).toContain(
      "Connection lost, trying to reconnect",
    );

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(screen.getByRole("status").textContent).toContain(
      "may be blocked in your network or region",
    );
  });

  it("keeps the offline wording — that cause has an obvious fix", () => {
    vi.useFakeTimers();
    useTradingStore.setState({ connectionStatus: "offline" });
    render(<ConnectionBanner />);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    expect(screen.getByRole("status").textContent).toContain("offline");
    expect(screen.getByRole("status").textContent).not.toContain("blocked");
  });

  it("forgets the escalation once the feed recovers", () => {
    vi.useFakeTimers();
    useTradingStore.setState({ connectionStatus: "reconnecting" });
    const { rerender } = render(<ConnectionBanner />);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByRole("status").textContent).toContain("blocked");

    // the feed comes back — banner disappears, escalation resets
    useTradingStore.setState({ connectionStatus: "live" });
    rerender(<ConnectionBanner />);
    expect(screen.queryByRole("status")).toBeNull();

    // and a later drop starts over with the short wording
    useTradingStore.setState({ connectionStatus: "reconnecting" });
    rerender(<ConnectionBanner />);
    expect(screen.getByRole("status").textContent).toContain(
      "Connection lost, trying to reconnect",
    );
  });
});

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ConnectionBanner from "./ConnectionBanner";
import { useTradingStore } from "../store/useTradingStore";

afterEach(() => {
  cleanup();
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

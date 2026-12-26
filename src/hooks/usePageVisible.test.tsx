import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePageVisible } from "./usePageVisible";

function Probe({ onVisible }: { onVisible: () => void }) {
  usePageVisible(onVisible);
  return null;
}

const setVisibility = (state: "visible" | "hidden") => {
  Object.defineProperty(document, "visibilityState", {
    value: state,
    configurable: true,
  });
  document.dispatchEvent(new Event("visibilitychange"));
};

afterEach(() => {
  cleanup();
  setVisibility("visible");
});

describe("usePageVisible (TR-11, RES-4)", () => {
  it("fires when a hidden tab becomes visible again", () => {
    const onVisible = vi.fn();
    render(<Probe onVisible={onVisible} />);

    setVisibility("hidden");
    expect(onVisible).not.toHaveBeenCalled();

    setVisibility("visible");
    expect(onVisible).toHaveBeenCalledTimes(1);
  });

  it("stays quiet while the tab remains visible", () => {
    const onVisible = vi.fn();
    render(<Probe onVisible={onVisible} />);

    setVisibility("visible");
    expect(onVisible).not.toHaveBeenCalled();
  });

  it("always calls the latest callback without re-subscribing", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Probe onVisible={first} />);

    rerender(<Probe onVisible={second} />);
    setVisibility("hidden");
    setVisibility("visible");

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});

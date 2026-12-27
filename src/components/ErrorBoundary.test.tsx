import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// React logs a caught render error through console.error — silence it so the
// test output stays clean (TR-19's "no console warnings" applies to the app)
const quietErrors = () => vi.spyOn(console, "error").mockImplementation(() => {});

function Boom({ of }: { of: boolean }) {
  if (of) throw new Error("boom");
  return <p>content</p>;
}

const APP_MESSAGE = "This page hit an unexpected error and couldn't load.";

describe("ErrorBoundary (TR-10/TR-19, NFR-5)", () => {
  it("renders its children when nothing throws", () => {
    render(
      <ErrorBoundary>
        <p>content</p>
      </ErrorBoundary>,
    );

    expect(screen.getByText("content")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("falls back with the chart wording when no message is given", () => {
    quietErrors();

    render(
      <ErrorBoundary>
        <Boom of />
      </ErrorBoundary>,
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain(
      "The chart hit an unexpected error and couldn't render.",
    );
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("uses the supplied app-root message and recovers on Retry (NFR-5)", () => {
    quietErrors();

    const view = render(
      <ErrorBoundary message={APP_MESSAGE}>
        <Boom of />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert").textContent).toContain(APP_MESSAGE);

    // the subtree heals while the fallback is still up — still guarded
    view.rerender(
      <ErrorBoundary message={APP_MESSAGE}>
        <Boom of={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeTruthy();

    // Retry clears the error and the healed subtree renders again (NFR-5)
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(screen.getByText("content")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

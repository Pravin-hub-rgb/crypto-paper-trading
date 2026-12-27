import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { usePageTitle } from "./usePageTitle";

beforeEach(() => {
  document.title = "";
});

afterEach(() => {
  cleanup();
});

describe("usePageTitle (TR-19, NFR-3)", () => {
  it("sets the tab title with the app suffix", () => {
    render(<Probe title="Portfolio" />);

    expect(document.title).toBe("Portfolio · Crypto Paper Trading");
  });

  it("follows the title it is given", () => {
    const view = render(<Probe title="Login" />);
    expect(document.title).toBe("Login · Crypto Paper Trading");

    view.rerender(<Probe title="Settings" />);
    expect(document.title).toBe("Settings · Crypto Paper Trading");
  });
});

function Probe({ title }: { title: string }) {
  usePageTitle(title);
  return null;
}

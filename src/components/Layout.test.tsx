import { cleanup, render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Layout from "./Layout";

beforeEach(() => {
  document.title = "";
});

afterEach(() => {
  cleanup();
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<div>home</div>} />
          <Route path="/portfolio" element={<div>portfolio page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe("Layout page titles (TR-19, NFR-3)", () => {
  it("names the current page in the tab", () => {
    renderAt("/portfolio");

    expect(document.title).toBe("Portfolio · Crypto Paper Trading");
  });

  it("defaults to Dashboard for the index route", () => {
    renderAt("/");

    expect(document.title).toBe("Dashboard · Crypto Paper Trading");
  });
});

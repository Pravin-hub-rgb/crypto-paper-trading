import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { ProtectedRoute } from "./ProtectedRoute";
import { useAuthStore } from "../store/useAuthStore";

beforeEach(() => {
  useAuthStore.setState({ activeTraderId: null });
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>login page</div>} />
        <Route
          path="/protected"
          element={
            <ProtectedRoute>
              <div>protected content</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  it("redirects logged-out visitors to /login", () => {
    renderAt("/protected");
    expect(screen.getByText("login page")).toBeTruthy();
  });

  it("renders children when logged in", () => {
    useAuthStore.setState({ activeTraderId: "demo-1" });
    renderAt("/protected");
    expect(screen.getByText("protected content")).toBeTruthy();
  });
});

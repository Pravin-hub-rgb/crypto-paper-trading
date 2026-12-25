import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Signup from "./Signup";
import { signupSchema } from "./signupSchema";
import { useTradingStore } from "../../store/useTradingStore";
import { useAuthStore } from "../../store/useAuthStore";
import { SEED_TRADERS } from "../../data/seedTraders";
import { SEED_TRADES } from "../../data/seedTrades";

// vitest runs without globals, so RTL cannot register its own auto-cleanup
afterEach(() => {
  cleanup();
});

beforeEach(() => {
  useTradingStore.setState({
    traders: { ...SEED_TRADERS },
    trades: SEED_TRADES,
    prices: {},
  });
  useAuthStore.setState({ activeTraderId: null });
});

describe("signupSchema rules (AUTH-1)", () => {
  const base = {
    nickname: "new_trader",
    username: "trader_d",
    password: "secret1",
  };

  it("accepts a valid sign-up", () => {
    expect(signupSchema.safeParse(base).success).toBe(true);
  });

  it("username must be 3 to 20 characters", () => {
    expect(signupSchema.safeParse({ ...base, username: "ab" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, username: "abc" }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, username: "a".repeat(20) }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, username: "a".repeat(21) }).success).toBe(false);
  });

  it("password must be at least 6 characters", () => {
    expect(signupSchema.safeParse({ ...base, password: "abcde" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, password: "abcdef" }).success).toBe(true);
  });

  it("nickname must be 3 to 16 characters", () => {
    expect(signupSchema.safeParse({ ...base, nickname: "ab" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, nickname: "abc" }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, nickname: "n".repeat(16) }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, nickname: "n".repeat(17) }).success).toBe(false);
  });

  it("nickname allows only letters, numbers and underscore", () => {
    expect(signupSchema.safeParse({ ...base, nickname: "Trader_9" }).success).toBe(true);
    expect(signupSchema.safeParse({ ...base, nickname: "bad name" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, nickname: "trader!" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...base, nickname: "héllo" }).success).toBe(false);
  });
});

function renderSignup() {
  return render(
    <MemoryRouter initialEntries={["/signup"]}>
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="/portfolio" element={<div>portfolio page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function fillForm(overrides: Partial<Record<string, string>> = {}) {
  const values = {
    nickname: "Fresh_One",
    username: "fresh_one",
    password: "secret1",
    ...overrides,
  };
  fireEvent.change(screen.getByLabelText("Nickname"), {
    target: { value: values.nickname },
  });
  fireEvent.change(screen.getByLabelText("Username"), {
    target: { value: values.username },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: values.password },
  });
}

describe("sign-up screen", () => {
  it("creates the trader, logs in automatically and lands on the portfolio", async () => {
    renderSignup();
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    await screen.findByText("portfolio page");

    const { activeTraderId } = useAuthStore.getState();
    expect(activeTraderId).toBeTruthy();

    // new trader: 10,000 starting cash, no trades of their own
    const trader = useTradingStore.getState().traders[activeTraderId!];
    expect(trader.cash).toBe(10000);
    expect(trader.isDemo).toBe(false);
    expect(
      useTradingStore.getState().trades.some((trade) => trade.traderId === trader.id),
    ).toBe(false);
  });

  it("shows a clear message for a taken username and does not log in", async () => {
    renderSignup();
    fillForm({ username: "TRADER_A" }); // case-insensitive duplicate of a seed
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/already taken/i);

    expect(screen.queryByText("portfolio page")).toBeNull();
    expect(useAuthStore.getState().activeTraderId).toBeNull();
  });

  it("keeps invalid forms on the page with field errors", async () => {
    renderSignup();
    fillForm({ password: "abc" }); // too short
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/at least 6 characters/i);

    expect(screen.queryByText("portfolio page")).toBeNull();
    expect(useAuthStore.getState().activeTraderId).toBeNull();
  });
});

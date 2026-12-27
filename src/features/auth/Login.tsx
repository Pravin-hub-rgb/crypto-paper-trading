import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import z from "zod";
import { useTradingStore } from "../../store/useTradingStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useState } from "react";
import { useNavigate, Navigate } from "react-router";
import { AuthTabs } from "./AuthTabs";
import { usePageTitle } from "../../hooks/usePageTitle";

const formSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});
type FormFields = z.infer<typeof formSchema>;

const inputClass =
  "mt-1 w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 outline-none transition placeholder:text-black/40 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 dark:border-white/15 dark:placeholder:text-text/60";

const labelClass = "block text-sm font-medium";
const errorClass = "mt-1 text-sm text-red-600 dark:text-red-400";

const DEMO_TRADERS = [
  { username: "trader_a", label: "Trader A" },
  { username: "trader_b", label: "Trader B" },
  { username: "trader_c", label: "Trader C" },
];

export default function Login() {
  usePageTitle("Login");
  const navigate = useNavigate();
  const [loginError, setLoginError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<FormFields>({ resolver: zodResolver(formSchema) });
  const selectTraderByUsername = useTradingStore(
    (state) => state.selectTraderByUsername,
  );
  const logIn = useAuthStore((state) => state.logIn);
  const logInAsTrader = useAuthStore((state) => state.logInAsTrader);
  const activeTraderId = useAuthStore((state) => state.activeTraderId);

  if (activeTraderId) {
    return <Navigate to="/" replace />;
  }

  const onDemoLogin = (username: string) => {
    const trader = selectTraderByUsername(username);
    if (!trader) return;
    logInAsTrader(trader.id);
    navigate("/");
  };
  const onSubmit = (data: FormFields) => {
    const result = logIn(data.username, data.password);
    if (result.ok) {
      setLoginError("");
      navigate("/");
    } else {
      setLoginError(result.error);
      reset({ username: data.username, password: "" }); // keeps the username typed
    }
  };
  return (
    <section className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-xl border border-black/10 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-[#12161F]">
        <AuthTabs />
        <h1 className="text-xl font-semibold">Log in</h1>
        <p className="mt-1 text-sm opacity-70">
          Welcome back to your paper trading account.
        </p>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="mt-6 space-y-4"
        >
          <div>
            <label htmlFor="username" className={labelClass}>
              Username
            </label>
            <input
              type="text"
              id="username"
              autoComplete="username"
              placeholder="e.g. trader_a"
              className={inputClass}
              {...register("username")}
            />
            {errors.username && (
              <p role="alert" className={errorClass}>
                {errors.username.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
            <input
              type="password"
              id="password"
              autoComplete="current-password"
              placeholder="••••••••"
              className={inputClass}
              {...register("password")}
            />
            {errors.password && (
              <p role="alert" className={errorClass}>
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-blue-600 px-4 py-2.5 font-medium text-white transition hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:opacity-60"
          >
            {isSubmitting ? "Logging in…" : "Log in"}
          </button>
        </form>
        {loginError && (
          <p role="alert" className={errorClass}>
            {loginError}
          </p>
        )}

        <div className="mt-6 border-t border-black/10 pt-4 dark:border-white/10">
          <p className="text-sm opacity-70">Quick demo login:</p>
          <div className="mt-2 flex flex-col gap-2">
            {DEMO_TRADERS.map((demo) => (
              <button
                key={demo.username}
                type="button"
                onClick={() => onDemoLogin(demo.username)}
                className="rounded-lg border border-black/15 px-4 py-2 text-sm font-medium transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:border-white/15 dark:hover:bg-white/10"
              >
                Login as {demo.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

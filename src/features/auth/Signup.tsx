import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useTradingStore } from "../../store/useTradingStore";
import { useAuthStore } from "../../store/useAuthStore";
import { AuthTabs } from "./AuthTabs";
import { signupSchema, type SignupFields } from "./signupSchema";

const inputClass =
  "mt-1 w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 outline-none transition placeholder:text-black/40 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 dark:border-white/15 dark:placeholder:text-text/60";

const labelClass = "block text-sm font-medium";
const errorClass = "mt-1 text-sm text-red-600 dark:text-red-400";

export default function Signup() {
  usePageTitle("Sign up");
  const navigate = useNavigate();
  const registerTrader = useTradingStore((state) => state.registerTrader);
  const logInAsTrader = useAuthStore((state) => state.logInAsTrader);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupFields>({ resolver: zodResolver(signupSchema) });

  const onSubmit = (data: SignupFields) => {
    const result = registerTrader(data);
    if (result.ok) {
      // automatic login: the new trader lands on their (empty) portfolio
      logInAsTrader(result.trader.id);
      navigate("/portfolio");
    } else {
      setError(result.field, { message: result.error });
    }
  };

  return (
    <section className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-xl border border-black/10 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-[#12161F]">
        <AuthTabs />
        <h1 className="text-xl font-semibold">Sign up</h1>
        <p className="mt-1 text-sm opacity-70">
          Create a new account.
        </p>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="mt-6 space-y-4"
        >
          <div>
            <label htmlFor="nickname" className={labelClass}>
              Nickname
            </label>
            <input
              type="text"
              id="nickname"
              autoComplete="nickname"
              placeholder="e.g. new_trader"
              className={inputClass}
              {...register("nickname")}
            />
            {errors.nickname && (
              <p role="alert" className={errorClass}>
                {errors.nickname.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="username" className={labelClass}>
              Username
            </label>
            <input
              type="text"
              id="username"
              autoComplete="username"
              placeholder="e.g. trader_d"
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
              autoComplete="new-password"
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
            {isSubmitting ? "Signing up…" : "Sign up"}
          </button>
        </form>
      </div>
    </section>
  );
}

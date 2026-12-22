import { Link, NavLink } from "react-router";
import { useAuthStore } from "../store/useAuthStore";
import { useTradingStore } from "../store/useTradingStore";

const linkClass =
    "rounded-md px-3 py-1.5 text-sm font-medium opacity-70 transition hover:bg-black/5 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:hover:bg-white/10";

const activeClass = "opacity-100 bg-black/5 dark:bg-white/10";

const logoutClass =
    "rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:hover:bg-blue-500";

const NAV_LINKS = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/portfolio", label: "Portfolio" },
  { to: "/history", label: "History" },
  { to: "/settings", label: "Settings" },
];

function NavExtra() {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);
  const logout = useAuthStore((state) => state.logout);
  if (activeTraderId) {
    return (
      <button onClick={() => logout()} className={logoutClass}>
        Logout
      </button>
    );
  }
  return (
    <NavLink to="/login" className={({ isActive }) => `${linkClass} ${isActive ? activeClass : ""}`}>
      Login
    </NavLink>
  );
}

export default function Navbar() {
    const activeTraderId = useAuthStore((state) => state.activeTraderId);
    const selectTraderById = useTradingStore((state) => state.selectTraderById);
    const trader = activeTraderId ? selectTraderById(activeTraderId) : undefined;

    return (
        <>
            <header className="sticky top-0 z-20 border-b border-black/10 bg-white/90 backdrop-blur dark:border-white/10 dark:bg-[#0B0E14]/90">
                <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
                    <Link
                        to="/"
                        className="flex items-center gap-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                    >
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-sm font-bold text-white">
                            ₿
                        </span>
                        <span>
                            Crypto Paper
                        </span>
                    </Link>
                    {trader ? (
                        <span className="text-sm font-medium opacity-70">
                            {trader.nickname} · ${trader.cash.toLocaleString()}
                        </span>
                    ) : null}
                    <nav aria-label="Main" className="hidden md:flex items-center gap-1">
                        {NAV_LINKS.map((link) => (
                            <NavLink
                                key={link.to}
                                to={link.to}
                                end={link.end}
                                className={({ isActive }) => `${linkClass} ${isActive ? activeClass : ""}`}
                            >
                                {link.label}
                            </NavLink>
                        ))}
                        <NavExtra />
                    </nav>
                </div>
            </header>
            <nav
                aria-label="Main"
                className="md:hidden fixed inset-x-0 bottom-0 z-20 border-t border-black/10 bg-white/90 p-1 backdrop-blur dark:border-white/10 dark:bg-[#0B0E14]/90"
            >
                <div className="flex">
                    {NAV_LINKS.map((link) => (
                        <NavLink
                            key={link.to}
                            to={link.to}
                            end={link.end}
                            className={({ isActive }) => `${linkClass} flex-1 text-center ${isActive ? activeClass : ""}`}
                        >
                            {link.label}
                        </NavLink>
                    ))}
                    <NavExtra />
                </div>
            </nav>
        </>
    );
}

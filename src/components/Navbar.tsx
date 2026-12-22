import { Link, NavLink } from "react-router";
import { useAuthStore } from "../store/useAuthStore";

const linkClass =
    "rounded-md px-3 py-1.5 text-sm font-medium opacity-70 transition hover:bg-black/5 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:hover:bg-white/10";

const activeClass = "opacity-100 bg-black/5 dark:bg-white/10";

const logoutClass =
    "rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:hover:bg-blue-500";

export default function Navbar() {
    const activeTraderId = useAuthStore((state) => state.activeTraderId);
    const logout = useAuthStore((state) => state.logout)
    return (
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
                        <span className="ml-2 hidden text-xs font-normal opacity-60 sm:inline">
                            paper trading
                        </span>
                    </span>
                </Link>

                <nav aria-label="Main" className="flex items-center gap-1">
                    <NavLink to="/" end className={({ isActive }) => `${linkClass} ${isActive ? activeClass : ""}`}>
                        Dashboard
                    </NavLink>
                    <NavLink to="/portfolio" className={({ isActive }) => `${linkClass} ${isActive ? activeClass : ""}`}>
                        Portfolio
                    </NavLink>
                    <NavLink to="/history" className={({ isActive }) => `${linkClass} ${isActive ? activeClass : ""}`}>
                        History
                    </NavLink>
                    <NavLink to="/settings" className={({ isActive }) => `${linkClass} ${isActive ? activeClass : ""}`}>
                        Settings
                    </NavLink>
                    {activeTraderId ? (
                        <button onClick={() => logout()} className={logoutClass}>
                            Logout
                        </button>
                    ) : (
                        <NavLink to="/login" className={({ isActive }) => `${linkClass} ${isActive ? activeClass : ""}`}>
                            Login
                        </NavLink>
                    )}
                </nav>
            </div>
        </header>
    );
}

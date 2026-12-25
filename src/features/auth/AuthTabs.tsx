import { NavLink } from "react-router";

const tabClass = ({ isActive }: { isActive: boolean }) =>
  `flex-1 rounded-md px-3 py-1.5 text-center text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
    isActive
      ? "bg-white shadow-sm dark:bg-[#12161F]"
      : "opacity-70 hover:opacity-100"
  }`;

/** Shared "Log in / Sign up" tab row for the auth pages (TR-7). */
export function AuthTabs() {
  return (
    <nav
      aria-label="Authentication"
      className="mb-4 flex gap-1 rounded-lg bg-black/5 p-1 dark:bg-white/10"
    >
      <NavLink to="/login" className={tabClass}>
        Log in
      </NavLink>
      <NavLink to="/signup" className={tabClass}>
        Sign up
      </NavLink>
    </nav>
  );
}

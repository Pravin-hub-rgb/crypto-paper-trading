import { Outlet, useLocation } from "react-router";
import Navbar from "./Navbar";
import PriceTicker from "./PriceTicker";
import ConnectionBanner from "./ConnectionBanner";
import { Toast } from "./Toast";
import { usePageTitle } from "../hooks/usePageTitle";

// TR-19 (NFR-3): each page names itself in the browser tab
const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/portfolio": "Portfolio",
  "/history": "History",
  "/settings": "Settings",
};

export default function Layout() {
  const { pathname } = useLocation();
  usePageTitle(PAGE_TITLES[pathname] ?? "Dashboard");
    return (
        <main className="pb-16 md:pb-0">
            <Navbar />
            <ConnectionBanner />
            <PriceTicker />
            <Outlet />
            <Toast />
            <footer className="border-t border-black/10 px-4 py-6 text-center text-xs opacity-60 dark:border-white/10">
                Paper trading demo — simulated data, not investment advice.
            </footer>
        </main>
    )
}

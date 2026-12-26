import { Outlet } from "react-router";
import Navbar from "./Navbar";
import PriceTicker from "./PriceTicker";
import ConnectionBanner from "./ConnectionBanner";
import { Toast } from "./Toast";

export default function Layout() {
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

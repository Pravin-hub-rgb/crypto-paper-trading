import { Outlet } from "react-router";
import Navbar from "./Navbar";
import PriceTicker from "./PriceTicker";

export default function Layout() {
    return (
        <main>
            <Navbar />
            <PriceTicker />
            <Outlet />
        </main>
    )
}
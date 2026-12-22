import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { useAuthStore } from "../store/useAuthStore";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const activeTraderId = useAuthStore((state) => state.activeTraderId);

  if (!activeTraderId) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
import { Link } from "react-router";

type EmptyStateProps = {
  message: string;
  /** EMP-1/EMP-2 navigate somewhere; EMP-3 acts in place — a union forces the pick. */
  action?: { label: string; to: string } | { label: string; onClick: () => void };
};

/**
 * Reusable empty-state block (SRS EMP-*). First use: TR-7 portfolio (EMP-1);
 * reused later by history (EMP-2) and alerts (EMP-3) — not copied.
 */
export function EmptyState({ message, action }: EmptyStateProps) {
  const className =
    "mt-4 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500";

  return (
    <div className="rounded-xl border border-dashed border-black/15 px-6 py-10 text-center dark:border-white/15">
      <p className="text-sm opacity-70">{message}</p>
      {action &&
        ("to" in action ? (
          <Link to={action.to} className={className}>
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={className}>
            {action.label}
          </button>
        ))}
    </div>
  );
}

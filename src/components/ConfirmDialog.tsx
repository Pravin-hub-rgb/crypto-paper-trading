import { useEffect, useRef } from "react";

type ConfirmDialogProps = {
  title: string;
  message: string;
  /** The destructive action's own name, e.g. "Clear all data". */
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * TR-18: the confirmation both danger-zone actions share (SET-5/SET-6).
 *
 * Conditionally rendered by the parent. Deliberate choices for destructive
 * actions: no click-outside dismissal (mis-clicks must not wipe an account),
 * Escape cancels, and focus starts on Cancel — the safe choice — not on the
 * button that would do the damage.
 */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        className="w-full max-w-sm rounded-xl border border-black/10 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#12161F]"
      >
        <h2 id="confirm-dialog-title" className="font-semibold">
          {title}
        </h2>
        <p
          id="confirm-dialog-message"
          className="mt-2 text-sm opacity-70"
        >
          {message}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-black/15 px-4 py-2 text-sm font-medium transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:border-white/15 dark:hover:bg-white/10"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

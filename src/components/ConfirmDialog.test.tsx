import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ConfirmDialog from "./ConfirmDialog";

afterEach(() => {
  cleanup();
});

const setup = () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmDialog
      title="Reset your account?"
      message="Cash goes back to $10,000 and all trades are cleared."
      confirmLabel="Reset account"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
};

describe("ConfirmDialog (TR-18)", () => {
  it("announces itself as an alert dialog with title and message", () => {
    setup();

    const dialog = screen.getByRole("alertdialog", {
      name: "Reset your account?",
      description: "Cash goes back to $10,000 and all trades are cleared.",
    });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(
      screen.getByRole("button", { name: "Reset account" }),
    ).toBeTruthy();
  });

  it("confirms and cancels through the two buttons", () => {
    const { onConfirm, onCancel } = setup();

    fireEvent.click(screen.getByRole("button", { name: "Reset account" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1); // still just the one
  });

  it("cancels on Escape — never confirms", () => {
    const { onConfirm, onCancel } = setup();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("starts focused on Cancel, the safe choice for a destructive action", () => {
    setup();

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Cancel" }),
    );
  });

  it("stays put when the overlay is clicked — no accidental wipes", () => {
    const { onConfirm, onCancel } = setup();

    // the backdrop is the dialog's parent div; a click there must do nothing
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(dialog.parentElement!);

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });
});

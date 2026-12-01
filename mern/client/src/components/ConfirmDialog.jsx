/* eslint-disable react/prop-types */
import { useEffect, useId, useRef } from "react";

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  tone = "danger",
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.returnValue = "";
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Progressive enhancement fallback for light-dismiss when closedby="any" is unsupported
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e) => {
      const rect = dialog.getBoundingClientRect();
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      );
    };

    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e) && !isBusy) {
        dialog.close("cancel");
      }
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [isBusy]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const result = dialog.returnValue;
    dialog.returnValue = "";
    if (result === "confirm") {
      onConfirm?.();
    } else {
      onCancel?.();
    }
  };

  const confirmBtnClasses =
    tone === "danger"
      ? "bg-rose-600 text-white hover:bg-rose-700 focus-visible:outline-rose-600"
      : "bg-[var(--brand-accent)] text-white hover:bg-[var(--brand-accent-hover)] focus-visible:outline-[var(--brand-accent)]";

  return (
    <dialog
      ref={dialogRef}
      {...{ closedby: isBusy ? "none" : "any" }}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={handleClose}
      onCancel={(e) => {
        if (isBusy) e.preventDefault();
      }}
      className="m-auto rounded-2xl p-6 shadow-2xl w-full"
    >
      <div className="flex items-start gap-4">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            tone === "danger" ? "bg-[var(--danger-soft)] text-[var(--danger)]" : "bg-emerald-500/12 text-[var(--brand-accent)]"
          }`}
          aria-hidden="true"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
            />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <h1 id={titleId} className="text-base font-semibold leading-6 text-[var(--text-primary)]">
            {title}
          </h1>
          {description && (
            <p id={descId} className="mt-2 text-sm leading-5 text-[var(--text-secondary)]">
              {description}
            </p>
          )}
        </div>
      </div>

      <form method="dialog" className="mt-6 flex flex-wrap-reverse justify-end gap-2.5">
        <button
          type="submit"
          value="cancel"
          autoFocus
          disabled={isBusy}
          className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)] disabled:opacity-50 cursor-pointer"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onConfirm?.()}
          className={`inline-flex h-9 items-center justify-center rounded-lg px-4 text-sm font-semibold shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60 cursor-pointer ${confirmBtnClasses}`}
        >
          {isBusy ? "Deleting…" : confirmLabel}
        </button>
      </form>
    </dialog>
  );
}

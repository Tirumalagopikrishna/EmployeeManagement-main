/* eslint-disable react/prop-types */
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  getAvatarColorClass,
  getInitials,
  getLevelBadgeClasses,
  normalizeLevel,
} from "../utils/employeeUtils";

export default function EmployeeDetailDialog({ record, onClose, onRequestDelete }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (record && !dialog.open) {
      dialog.returnValue = "";
      dialog.showModal();
    } else if (!record && dialog.open) {
      dialog.close();
    }
    setCopied(false);
  }, [record]);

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
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const handleCopyId = async () => {
    if (!record?._id) return;
    try {
      await navigator.clipboard.writeText(record._id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in non-secure contexts
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...{ closedby: "any" }}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose?.();
      }}
      className="m-auto rounded-2xl p-0 shadow-2xl w-full overflow-hidden"
    >
      {record && (
        <div>
          <div className="flex items-start justify-between border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 px-6 py-5">
            <div className="flex items-center gap-4 min-w-0">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-bold shadow-sm ${getAvatarColorClass(
                  record.name
                )}`}
                aria-hidden="true"
              >
                {getInitials(record.name)}
              </div>
              <div className="min-w-0">
                <h1 id={titleId} className="truncate text-lg font-semibold text-[var(--text-primary)]">
                  {record.name}
                </h1>
                <p className="truncate text-sm text-[var(--text-secondary)]">{record.position}</p>
              </div>
            </div>
            <form method="dialog">
              <button
                type="submit"
                autoFocus
                aria-label="Close employee details"
                className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)] cursor-pointer"
              >
                <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                </svg>
              </button>
            </form>
          </div>

          <dl className="grid grid-cols-1 gap-4 px-6 py-5 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Role / Position
              </dt>
              <dd className="mt-1 font-medium text-[var(--text-primary)]">{record.position || "—"}</dd>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Seniority Level
              </dt>
              <dd className="mt-1.5">
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getLevelBadgeClasses(
                    record.level
                  )}`}
                >
                  {normalizeLevel(record.level) || "Unspecified"}
                </span>
              </dd>
            </div>
            <div className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] p-3.5">
              <dt className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                MongoDB Document ID
              </dt>
              <dd className="mt-1.5 flex items-center justify-between gap-2">
                <code className="truncate rounded bg-[var(--surface-elevated)] px-2 py-1 font-mono text-xs text-[var(--text-secondary)]">
                  {record._id}
                </code>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  {copied ? "Copied" : "Copy ID"}
                </button>
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/40 px-6 py-4">
            <button
              type="button"
              onClick={() => {
                dialogRef.current?.close();
                onRequestDelete?.(record);
              }}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-rose-500/30 bg-[var(--danger-soft)] px-3.5 text-sm font-medium text-[var(--danger)] transition hover:bg-rose-500/20 cursor-pointer"
            >
              Delete Record
            </button>
            <div className="flex items-center gap-2">
              <form method="dialog">
                <button
                  type="submit"
                  className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  Close
                </button>
              </form>
              <Link
                to={`/edit/${record._id}`}
                onClick={() => dialogRef.current?.close()}
                className="inline-flex h-9 items-center justify-center rounded-lg bg-[var(--brand-accent)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--brand-accent-hover)]"
              >
                Edit Employee
              </Link>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

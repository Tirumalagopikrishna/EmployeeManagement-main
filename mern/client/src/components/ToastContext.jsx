/* eslint-disable react/prop-types */
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ToastContext } from "./toastStore";

function ToastItem({ toast, onDismiss, index }) {
  const ref = useRef(null);
  const timerRef = useRef(null);
  const pausedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleAutoDismiss = useCallback(() => {
    clearTimer();
    if (toast.persistent) return;
    timerRef.current = setTimeout(() => {
      if (!pausedRef.current) {
        onDismiss(toast.id, false);
      }
    }, toast.duration ?? 4500);
  }, [clearTimer, onDismiss, toast.duration, toast.id, toast.persistent]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof el.showPopover === "function") {
      try {
        el.showPopover();
      } catch {
        el.classList.add(":popover-open");
      }
    } else {
      el.classList.add(":popover-open");
    }
    scheduleAutoDismiss();
    return () => clearTimer();
  }, [clearTimer, scheduleAutoDismiss]);

  const handlePause = () => {
    pausedRef.current = true;
    clearTimer();
  };

  const handleResume = () => {
    pausedRef.current = false;
    scheduleAutoDismiss();
  };

  const toneClasses =
    toast.type === "error"
      ? "border-rose-500/35"
      : toast.type === "warning"
        ? "border-amber-500/35"
        : "border-emerald-500/35";

  const iconColor =
    toast.type === "error"
      ? "text-rose-500"
      : toast.type === "warning"
        ? "text-amber-500"
        : "text-emerald-500";

  return (
    <div
      ref={ref}
      id={toast.domId}
      {...{ popover: "manual" }}
      data-toast-id={toast.id}
      style={{
        insetBlockEnd: `${1 + index * 4.5}rem`,
      }}
      onMouseEnter={handlePause}
      onMouseLeave={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
      className={`toast-popover items-start gap-3 rounded-xl px-4 py-3 shadow-lg ${toneClasses}`}
    >
      <span className={`mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true">
        {toast.type === "error" ? (
          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
              clipRule="evenodd"
            />
          </svg>
        ) : (
          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </span>
      <div className="min-w-0 flex-1">
        {toast.title && <p className="text-sm font-semibold leading-5">{toast.title}</p>}
        {toast.message && (
          <p className="text-xs leading-4 text-[var(--text-secondary)] mt-0.5">{toast.message}</p>
        )}
      </div>
      <button
        type="button"
        {...{ popovertarget: toast.domId, popovertargetaction: "hide" }}
        aria-label="Close notification"
        onClick={() => onDismiss(toast.id, true)}
        className="shrink-0 rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]"
      >
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
        </svg>
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const baseId = useId();
  const counterRef = useRef(0);
  const triggerFocusRef = useRef(null);

  const dismissToast = useCallback((id, manual = false) => {
    setToasts((prev) => {
      const idx = prev.findIndex((t) => t.id === id);
      const next = prev.filter((t) => t.id !== id);
      if (manual) {
        requestAnimationFrame(() => {
          if (next.length > 0) {
            const targetToast = next[Math.min(idx, next.length - 1)];
            const btn = document.querySelector(`[data-toast-id="${targetToast.id}"] button`);
            btn?.focus();
          } else {
            triggerFocusRef.current?.focus?.();
            triggerFocusRef.current = null;
          }
        });
      }
      return next;
    });
  }, []);

  const notify = useCallback(
    ({ title, message, type = "success", duration = 4500, persistent = false }) => {
      if (document.querySelector("dialog:modal")) {
        return;
      }
      triggerFocusRef.current = document.activeElement;
      counterRef.current += 1;
      const id = `${counterRef.current}`;
      const domId = `${baseId}-toast-${id}`;

      const spoken = [title, message].filter(Boolean).join(". ");
      if (typeof document.ariaNotify === "function") {
        document.ariaNotify(spoken);
      } else {
        setLiveAnnouncement("");
        requestAnimationFrame(() => setLiveAnnouncement(spoken));
      }

      setToasts((prev) => [...prev.slice(-3), { id, domId, title, message, type, duration, persistent }]);
    },
    [baseId]
  );

  return (
    <ToastContext.Provider value={{ notify, dismissToast }}>
      {children}
      <p className="visually-hidden">Screen reader announcements</p>
      <div aria-live="polite" className="visually-hidden">
        {liveAnnouncement}
      </div>
      <div role="region" aria-label="Notifications">
        {toasts.map((toast, index) => (
          <ToastItem key={toast.id} toast={toast} index={index} onDismiss={dismissToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

import { useEffect, useId, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToast } from "./toastStore";
import { apiUrl, parseJsonResponse } from "../utils/api";
import {
  COMMON_POSITIONS,
  getAvatarColorClass,
  getInitials,
  getLevelBadgeClasses,
  normalizeLevel,
  SENIORITY_LEVELS,
} from "../utils/employeeUtils";

const LEVEL_RADIO_CONFIG = [
  { id: "positionIntern", value: "Intern", desc: "Student or early-career trainee" },
  { id: "positionJunior", value: "Junior", desc: "0–2 years experience" },
  { id: "positionMid", value: "Mid", desc: "2–5 years experience" },
  { id: "positionSenior", value: "Senior", desc: "5+ years or technical lead" },
];

export default function Record() {
  const [form, setForm] = useState({
    name: "",
    position: "",
    level: "",
  });
  const [isNew, setIsNew] = useState(true);
  const [isLoadingRecord, setIsLoadingRecord] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [liveErrorAnnouncement, setLiveErrorAnnouncement] = useState("");

  const params = useParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  const formRef = useRef(null);
  const positionListId = useId();
  const formHeadingId = useId();
  const announceTimerRef = useRef(null);
  const announcedFieldRef = useRef(null);

  useEffect(() => {
    const id = params.id?.toString();
    if (!id) {
      setIsNew(true);
      setForm({ name: "", position: "", level: "" });
      setIsLoadingRecord(false);
      return;
    }

    let cancelled = false;
    async function fetchData() {
      setIsNew(false);
      setIsLoadingRecord(true);
      setSubmitError(null);
      try {
        const response = await fetch(apiUrl(`/record/${id}`));
        if (!response.ok) {
          throw new Error(`Unable to load record (HTTP ${response.status})`);
        }
        const record = await parseJsonResponse(response);
        if (!record) {
          navigate("/");
          return;
        }
        if (!cancelled) {
          setForm({
            name: record.name || "",
            position: record.position || "",
            level: normalizeLevel(record.level),
          });
        }
      } catch (err) {
        if (!cancelled) {
          setSubmitError(err.message || "Failed to fetch employee record.");
        }
      } finally {
        if (!cancelled) {
          setIsLoadingRecord(false);
        }
      }
    }
    fetchData();
    return () => {
      cancelled = true;
    };
  }, [params.id, navigate]);

  // Synchronize aria-invalid and dynamic error aria-describedby with :user-invalid
  useEffect(() => {
    const formEl = formRef.current;
    if (!formEl) return;

    const supportsUserInvalid =
      typeof CSS !== "undefined" && CSS.supports("selector(:user-invalid)");
    const dirtyState = new WeakMap();
    const flagged = new WeakSet();
    const announced = new WeakSet();

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const announceFieldError = (el) => {
      const errorEl = el.dataset.error ? document.getElementById(el.dataset.error) : null;
      if (!errorEl) return;
      const labelText = el.labels?.[0]?.textContent?.replace("*", "").trim();
      const prefix = labelText ? `${labelText}: ` : "";
      const text = errorEl.textContent?.replace(/\s+/g, " ").trim() || "";
      clearTimeout(announceTimerRef.current);
      setLiveErrorAnnouncement("");
      announcedFieldRef.current = el;
      announceTimerRef.current = setTimeout(() => {
        setLiveErrorAnnouncement(`${prefix}${text}`);
      }, 500);
    };

    const syncAria = (el, announce = false) => {
      if (!el?.matches?.("input, select, textarea")) return;
      let isInvalid = false;
      if (supportsUserInvalid) {
        isInvalid = el.matches(":user-invalid");
      } else {
        const state = dirtyState.get(el);
        isInvalid = Boolean(state?.hasInteracted && state?.hasBlurred && !el.validity.valid);
        el.classList.toggle("user-invalid-fallback", isInvalid);
        el.classList.toggle("user-valid-fallback", Boolean(state?.hasBlurred && el.validity.valid));
      }

      if (isInvalid) {
        if (announce && !announced.has(el)) {
          announceFieldError(el);
          announced.add(el);
        }
        el.setAttribute("aria-invalid", "true");
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
        el.setAttribute("aria-invalid", "false");
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedFieldRef.current === el) {
          clearTimeout(announceTimerRef.current);
          setLiveErrorAnnouncement("");
        }
      }
    };

    formEl.querySelectorAll("input, select, textarea").forEach((el) => {
      el.setAttribute("aria-invalid", "false");
    });

    const onBlur = (e) => {
      if (!supportsUserInvalid && e.target?.matches?.("input, select, textarea")) {
        const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
        st.hasBlurred = true;
        dirtyState.set(e.target, st);
      }
      syncAria(e.target, true);
    };

    const onInput = (e) => {
      if (!supportsUserInvalid && e.target?.matches?.("input, select, textarea")) {
        const st = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
        st.hasInteracted = true;
        dirtyState.set(e.target, st);
      }
      if (e.target?.hasAttribute?.("aria-invalid")) {
        syncAria(e.target, false);
      }
    };

    const onChange = (e) => {
      if (!supportsUserInvalid && e.target?.matches?.("input, select, textarea")) {
        dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
      }
      syncAria(e.target, true);
    };

    const onInvalid = (e) => {
      if (!supportsUserInvalid) {
        dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
      }
      announced.add(e.target);
      syncAria(e.target, false);
    };

    formEl.addEventListener("blur", onBlur, true);
    formEl.addEventListener("input", onInput);
    formEl.addEventListener("change", onChange, true);
    formEl.addEventListener("invalid", onInvalid, true);

    return () => {
      clearTimeout(announceTimerRef.current);
      formEl.removeEventListener("blur", onBlur, true);
      formEl.removeEventListener("input", onInput);
      formEl.removeEventListener("change", onChange, true);
      formEl.removeEventListener("invalid", onInvalid, true);
    };
  }, [isLoadingRecord]);

  function updateForm(value) {
    setForm((prev) => ({ ...prev, ...value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSubmitError(null);

    const payload = {
      name: form.name.trim(),
      position: form.position.trim(),
      level: form.level,
    };

    if (!payload.name || !payload.position || !payload.level) {
      setSubmitError("Please complete all required employee fields before saving.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(apiUrl(isNew ? "/record" : `/record/${params.id}`), {
        method: isNew ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      notify({
        title: isNew ? "Employee created" : "Employee updated",
        message: `${payload.name} (${payload.position}) was saved.`,
      });
      navigate("/");
    } catch (err) {
      setSubmitError(err.message || "A problem occurred while saving the employee record.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const previewName = form.name.trim() || "New Employee";
  const previewPosition = form.position.trim() || "Role / Position";
  const previewLevel = normalizeLevel(form.level);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Link to="/" className="hover:text-[var(--text-primary)] hover:underline">
              Directory
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--text-secondary)]">
              {isNew ? "Create Employee" : "Edit Employee"}
            </span>
          </nav>
          <h1 id={formHeadingId} className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {isNew ? "Create Employee Record" : "Update Employee Record"}
          </h1>
        </div>

        <Link
          to="/"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)]"
        >
          Back to Directory
        </Link>
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          <strong className="font-semibold">Error: </strong>
          {submitError}
        </div>
      )}

      <div aria-live="polite" className="visually-hidden">
        {liveErrorAnnouncement}
      </div>

      {isLoadingRecord ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 animate-pulse space-y-5">
          <div className="h-5 w-48 rounded bg-[var(--surface-elevated)]" />
          <div className="h-11 w-full max-w-md rounded-xl bg-[var(--surface-elevated)]" />
          <div className="h-11 w-full max-w-md rounded-xl bg-[var(--surface-elevated)]" />
          <div className="h-24 w-full rounded-xl bg-[var(--surface-elevated)]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Form Card */}
          <form
            ref={formRef}
            onSubmit={onSubmit}
            aria-labelledby={formHeadingId}
            className="lg:col-span-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xs space-y-6"
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Employee Details</h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Required fields are marked with <span aria-hidden="true">*</span>
                <span className="visually-hidden">an asterisk</span>.
              </p>
            </div>

            {/* Full Name */}
            <div className="field-group flex flex-col gap-1.5">
              <label htmlFor="name" className="text-sm font-medium text-[var(--text-primary)]">
                Full Name <span className="text-rose-500" aria-hidden="true">*</span>
              </label>
              <span id="name-hint" className="text-xs text-[var(--text-muted)]">
                Enter the employee&apos;s full name (2–80 characters).
              </span>
              <input
                type="text"
                name="name"
                id="name"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                enterKeyHint="next"
                aria-describedby="name-hint"
                data-error="name-error"
                placeholder="e.g. Jane Smith"
                value={form.name}
                onChange={(e) => updateForm({ name: e.target.value })}
                className="min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-accent)] focus:outline-2 focus:outline-[var(--brand-accent)]/30"
              />
              <div id="name-error" className="field-error-msg items-center gap-1.5 text-xs font-medium mt-0.5">
                <span role="img" aria-label="Error">⚠</span>
                <span>Please enter a valid employee name (at least 2 characters).</span>
              </div>
            </div>

            {/* Position / Role */}
            <div className="field-group flex flex-col gap-1.5">
              <label htmlFor="position" className="text-sm font-medium text-[var(--text-primary)]">
                Position / Role <span className="text-rose-500" aria-hidden="true">*</span>
              </label>
              <span id="position-hint" className="text-xs text-[var(--text-muted)]">
                Type a role or pick from common titles.
              </span>
              <input
                type="text"
                name="position"
                id="position"
                list={positionListId}
                required
                minLength={2}
                maxLength={80}
                autoComplete="organization-title"
                enterKeyHint="next"
                aria-describedby="position-hint"
                data-error="position-error"
                placeholder="e.g. Developer Advocate"
                value={form.position}
                onChange={(e) => updateForm({ position: e.target.value })}
                className="min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] px-3.5 py-2 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-accent)] focus:outline-2 focus:outline-[var(--brand-accent)]/30"
              />
              <datalist id={positionListId}>
                {COMMON_POSITIONS.map((title) => (
                  <option key={title} value={title} />
                ))}
              </datalist>
              <div id="position-error" className="field-error-msg items-center gap-1.5 text-xs font-medium mt-0.5">
                <span role="img" aria-label="Error">⚠</span>
                <span>Please enter the employee&apos;s role or position (at least 2 characters).</span>
              </div>
            </div>

            {/* Seniority Level */}
            <fieldset className="field-group space-y-2.5">
              <legend className="text-sm font-medium text-[var(--text-primary)]">
                Seniority Level <span className="text-rose-500" aria-hidden="true">*</span>
              </legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {LEVEL_RADIO_CONFIG.map((opt) => {
                  const checked = form.level === opt.value;
                  return (
                    <label
                      key={opt.id}
                      htmlFor={opt.id}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 transition cursor-pointer ${
                        checked
                          ? "border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/70 ring-1 ring-[var(--brand-accent)]"
                          : "border-[var(--border-subtle)] bg-[var(--surface-canvas)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <input
                        id={opt.id}
                        name="positionOptions"
                        type="radio"
                        value={opt.value}
                        required
                        checked={checked}
                        data-error="level-error"
                        onChange={(e) => updateForm({ level: e.target.value })}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer"
                      />
                      <span className="leading-tight">
                        <span className="block text-sm font-semibold text-[var(--text-primary)]">
                          {opt.value}
                        </span>
                        <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                          {opt.desc}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <div id="level-error" className="field-error-msg items-center gap-1.5 text-xs font-medium">
                <span role="img" aria-label="Error">⚠</span>
                <span>Please select a seniority level ({SENIORITY_LEVELS.join(", ")}).</span>
              </div>
            </fieldset>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border-subtle)] pt-5">
              <Link
                to="/"
                className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[var(--brand-accent)] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--brand-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)] disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? "Saving…" : "Save Employee Record"}
              </button>
            </div>
          </form>

          {/* Live Directory Card Preview */}
          <aside aria-label="Live card preview" className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Live Directory Preview
                </span>
                <span className="rounded-full bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                  {isNew ? "Draft" : "Editing"}
                </span>
              </div>

              <div className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-bold shadow-xs ${getAvatarColorClass(
                      previewName
                    )}`}
                    aria-hidden="true"
                  >
                    {getInitials(previewName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-[var(--text-primary)]">
                      {previewName}
                    </p>
                    <p className="truncate text-sm text-[var(--text-secondary)]">{previewPosition}</p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                  <span className="text-xs text-[var(--text-muted)]">Seniority</span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getLevelBadgeClasses(
                      previewLevel
                    )}`}
                  >
                    {previewLevel || "Not selected"}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-xs leading-5 text-[var(--text-muted)]">
                Changes are persisted to your MongoDB Atlas <code className="font-mono">employees.records</code> collection when saved.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

import { useEffect } from "react";
import { NavLink } from "react-router-dom";

function getSystemScheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyMetaScheme(value) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.content = value ?? "light dark";
  }
}

export default function Navbar() {
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== "color-scheme") return;
      const val = e.newValue === "light" || e.newValue === "dark" ? e.newValue : null;
      applyMetaScheme(val);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const handleToggleTheme = () => {
    let stored = null;
    try {
      const raw = localStorage.getItem("color-scheme");
      if (raw === "light" || raw === "dark") stored = raw;
    } catch {
      // Ignore storage access errors
    }

    const system = getSystemScheme();
    const currentlyRendered = stored ?? system;
    const target = currentlyRendered === "dark" ? "light" : "dark";

    try {
      if (target === system) {
        localStorage.removeItem("color-scheme");
        applyMetaScheme("light dark");
      } else {
        localStorage.setItem("color-scheme", target);
        applyMetaScheme(target);
      }
    } catch {
      applyMetaScheme(target === system ? "light dark" : target);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <NavLink
            to="/"
            className="group flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-accent)]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-accent-soft)] text-[var(--brand-accent)] ring-1 ring-inset ring-emerald-500/20 transition group-hover:scale-105">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.35 2.15a.5.5 0 00-.7 0C9.7 4.25 6 8.65 6 13.2c0 3.7 2.4 6.2 5.25 7.15l.25 2.15h1l.25-2.15C15.6 19.4 18 16.9 18 13.2c0-4.55-3.7-8.95-5.65-11.05zM12 19.1V7.6c.2 0 .45.1.45.35l.15 10.6c-.18.23-.4.4-.6.55z" />
              </svg>
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-[var(--text-primary)] sm:text-base">
                PeopleOps
              </span>
              <span className="hidden text-[11px] font-medium text-[var(--text-muted)] sm:block">
                Employee Directory
              </span>
            </div>
          </NavLink>

          <nav aria-label="Primary" className="hidden items-center gap-1 sm:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-[var(--surface-elevated)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                }`
              }
            >
              Directory
            </NavLink>
            <NavLink
              to="/create"
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-[var(--surface-elevated)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                }`
              }
            >
              Add Record
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)] cursor-pointer"
          >
            <span className="theme-show-when-light items-center justify-center">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"
                />
              </svg>
              <span className="visually-hidden">Switch to dark theme</span>
            </span>
            <span className="theme-show-when-dark items-center justify-center">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"
                />
              </svg>
              <span className="visually-hidden">Switch to light theme</span>
            </span>
          </button>

          <NavLink
            to="/create"
            className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--brand-accent)] px-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--brand-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-accent)]"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
            </svg>
            Create Employee
          </NavLink>
        </div>
      </div>
    </header>
  );
}

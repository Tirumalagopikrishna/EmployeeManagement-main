/* eslint-disable react/prop-types */
import { useMemo } from "react";
import { normalizeLevel, SENIORITY_LEVELS } from "../utils/employeeUtils";

const LEVEL_BAR_COLORS = {
  Intern: "bg-sky-500",
  Junior: "bg-emerald-500",
  Mid: "bg-amber-500",
  Senior: "bg-violet-500",
};

export default function StatsGrid({
  records,
  filteredCount,
  activeLevel,
  onSelectLevel,
  isLoading,
}) {
  const stats = useMemo(() => {
    const counts = { Intern: 0, Junior: 0, Mid: 0, Senior: 0, Other: 0 };
    const roleCounts = new Map();

    for (const r of records) {
      const lvl = normalizeLevel(r.level);
      if (lvl in counts) {
        counts[lvl] += 1;
      } else {
        counts.Other += 1;
      }

      const pos = (r.position || "").trim();
      if (pos) {
        roleCounts.set(pos, (roleCounts.get(pos) || 0) + 1);
      }
    }

    let topRole = "—";
    let topRoleCount = 0;
    for (const [role, count] of roleCounts.entries()) {
      if (count > topRoleCount) {
        topRole = role;
        topRoleCount = count;
      }
    }

    const total = records.length;
    const seniorShare = total > 0 ? Math.round((counts.Senior / total) * 100) : 0;

    return {
      total,
      counts,
      uniqueRoles: roleCounts.size,
      topRole,
      topRoleCount,
      seniorShare,
    };
  }, [records]);

  return (
    <section aria-label="Workforce Overview" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Total Headcount
          </span>
          <span className="rounded-lg bg-emerald-500/10 p-1.5 text-[var(--brand-accent)]" aria-hidden="true">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
              />
            </svg>
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <p className="text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {isLoading ? "—" : stats.total}
          </p>
          {!isLoading && filteredCount !== stats.total && (
            <span className="text-xs font-medium text-[var(--text-muted)]">
              ({filteredCount} shown)
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">Active records in MongoDB Atlas</p>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Distinct Positions
          </span>
          <span className="rounded-lg bg-sky-500/10 p-1.5 text-sky-500" aria-hidden="true">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0"
              />
            </svg>
          </span>
        </div>
        <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
          {isLoading ? "—" : stats.uniqueRoles}
        </p>
        <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
          Top role: <span className="font-medium text-[var(--text-primary)]">{stats.topRole}</span>
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Senior Talent
          </span>
          <span className="rounded-lg bg-violet-500/10 p-1.5 text-violet-500" aria-hidden="true">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
              />
            </svg>
          </span>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <p className="text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {isLoading ? "—" : stats.counts.Senior}
          </p>
          {!isLoading && (
            <span className="text-xs font-semibold text-violet-500 tabular-nums">
              {stats.seniorShare}% of team
            </span>
          )}
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Intern {stats.counts.Intern} · Junior {stats.counts.Junior} · Mid {stats.counts.Mid}
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Seniority Mix
          </span>
          {activeLevel !== "All" && (
            <button
              type="button"
              onClick={() => onSelectLevel("All")}
              className="text-xs font-medium text-[var(--brand-accent)] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div
          className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]"
          role="img"
          aria-label="Seniority distribution bar"
        >
          {stats.total > 0 &&
            SENIORITY_LEVELS.map((lvl) => {
              const pct = (stats.counts[lvl] / stats.total) * 100;
              if (pct <= 0) return null;
              return (
                <div
                  key={lvl}
                  style={{ width: `${pct}%` }}
                  className={`${LEVEL_BAR_COLORS[lvl]} transition-all duration-300`}
                  title={`${lvl}: ${stats.counts[lvl]} (${Math.round(pct)}%)`}
                />
              );
            })}
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
          {SENIORITY_LEVELS.map((lvl) => {
            const isSelected = activeLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onSelectLevel(isSelected ? "All" : lvl)}
                aria-pressed={isSelected}
                className={`flex items-center justify-between rounded-md px-1.5 py-0.5 text-xs transition cursor-pointer ${
                  isSelected
                    ? "bg-[var(--surface-elevated)] font-semibold text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${LEVEL_BAR_COLORS[lvl]}`} aria-hidden="true" />
                  {lvl}
                </span>
                <span className="tabular-nums font-medium">{stats.counts[lvl]}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

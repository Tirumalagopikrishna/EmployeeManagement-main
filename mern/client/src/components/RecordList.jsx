import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ConfirmDialog from "./ConfirmDialog";
import EmployeeDetailDialog from "./EmployeeDetailDialog";
import StatsGrid from "./StatsGrid";
import { useToast } from "./toastStore";
import { apiUrl, parseJsonResponse } from "../utils/api";
import {
  exportRecordsToCsv,
  getAvatarColorClass,
  getInitials,
  getLevelBadgeClasses,
  getLevelSortRank,
  normalizeLevel,
  SENIORITY_LEVELS,
} from "../utils/employeeUtils";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const SUPPORTS_INVOKER_COMMANDS =
  typeof HTMLButtonElement !== "undefined" && "commandForElement" in HTMLButtonElement.prototype;

function SortIcon() {
  return (
    <svg
      className="sort-indicator h-3.5 w-3.5 shrink-0"
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M10 3a.75.75 0 01.55.24l3.25 3.5a.75.75 0 11-1.1 1.02L10 4.852 7.3 7.76a.75.75 0 01-1.1-1.02l3.25-3.5A.75.75 0 0110 3z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export default function RecordList() {
  const [records, setRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table");
  const [sortConfig, setSortConfig] = useState({ key: "name", direction: "ascending" });
  const [sortStatusText, setSortStatusText] = useState("");

  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [detailRecord, setDetailRecord] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { notify } = useToast();
  const tableId = useId();
  const captionId = useId();
  const tableRef = useRef(null);
  const searchInputRef = useRef(null);
  const selectAllRef = useRef(null);

  const fetchRecords = useCallback(async (showFeedback = false) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(apiUrl("/record/"));
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data = await parseJsonResponse(response);
      setRecords(Array.isArray(data) ? data : []);
      if (showFeedback) {
        notify({ title: "Directory refreshed", message: `Loaded ${data.length} records.` });
      }
    } catch (err) {
      setError(err.message || "Unable to load employee records.");
    } finally {
      setIsLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchRecords(false);
  }, [fetchRecords]);

  // Keyboard shortcut: '/' focuses the search bar when not typing in an input
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.querySelector("dialog:modal")) {
        return;
      }
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = records.filter((rec) => {
      const normalized = normalizeLevel(rec.level);
      if (levelFilter !== "All" && normalized !== levelFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (rec.name || "").toLowerCase().includes(q) ||
        (rec.position || "").toLowerCase().includes(q) ||
        normalized.toLowerCase().includes(q) ||
        (rec._id || "").toLowerCase().includes(q)
      );
    });

    const factor = sortConfig.direction === "ascending" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortConfig.key === "level") {
        const diff = getLevelSortRank(a.level) - getLevelSortRank(b.level);
        if (diff !== 0) return factor * diff;
        return collator.compare(a.name || "", b.name || "");
      }
      const valA = (a[sortConfig.key] || "").toString().trim();
      const valB = (b[sortConfig.key] || "").toString().trim();
      return factor * collator.compare(valA, valB);
    });
  }, [records, searchQuery, levelFilter, sortConfig]);

  const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const visibleRecords = useMemo(() => {
    if (pageSize === "all") return filteredAndSorted;
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, pageSize, safePage]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, levelFilter, pageSize]);

  // Handle invoker commands for sorting on the table
  const handleSortByKey = useCallback(
    (key, label) => {
      setSortConfig((prev) => {
        const direction =
          prev.key === key && prev.direction === "ascending" ? "descending" : "ascending";
        setSortStatusText(`Sorted by ${label}, ${direction}, ${filteredAndSorted.length} rows`);
        return { key, direction };
      });
    },
    [filteredAndSorted.length]
  );

  useEffect(() => {
    const table = tableRef.current;
    if (!table || !SUPPORTS_INVOKER_COMMANDS) return;

    const onCommand = (event) => {
      if (event.command !== "--sort" || !event.source) return;
      const key = event.source.dataset.sortKey;
      const label = event.source.textContent.trim();
      if (key) {
        handleSortByKey(key, label);
      }
    };

    table.addEventListener("command", onCommand);
    return () => table.removeEventListener("command", onCommand);
  }, [handleSortByKey]);

  // Indeterminate state for Select All checkbox
  const allVisibleSelected =
    visibleRecords.length > 0 && visibleRecords.every((r) => selectedIds.has(r._id));
  const someVisibleSelected =
    visibleRecords.some((r) => selectedIds.has(r._id)) && !allVisibleSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        for (const r of visibleRecords) next.delete(r._id);
      } else {
        for (const r of visibleRecords) next.add(r._id);
      }
      return next;
    });
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const idsToDelete =
        deleteTarget.type === "bulk" ? deleteTarget.ids : [deleteTarget.record._id];

      const results = await Promise.all(
        idsToDelete.map((id) => fetch(apiUrl(`/record/${id}`), { method: "DELETE" }))
      );

      const failed = results.filter((res) => !res.ok);
      if (failed.length > 0) {
        throw new Error(`Failed to delete ${failed.length} record(s).`);
      }

      const idSet = new Set(idsToDelete);
      setRecords((prev) => prev.filter((r) => !idSet.has(r._id)));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of idsToDelete) next.delete(id);
        return next;
      });

      const deletedLabel =
        deleteTarget.type === "bulk"
          ? `${idsToDelete.length} employee records removed`
          : `${deleteTarget.record.name} removed`;

      setDeleteTarget(null);
      requestAnimationFrame(() => {
        notify({ title: "Deleted", message: deletedLabel });
      });
    } catch (err) {
      setDeleteTarget(null);
      requestAnimationFrame(() => {
        notify({
          title: "Delete failed",
          message: err.message || "Could not delete record(s).",
          type: "error",
        });
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportCsv = (onlySelected = false) => {
    const source = onlySelected
      ? records.filter((r) => selectedIds.has(r._id))
      : filteredAndSorted;

    if (source.length === 0) {
      notify({
        title: "Nothing to export",
        message: "No matching employee records available.",
        type: "warning",
      });
      return;
    }

    exportRecordsToCsv(source, `employees-${new Date().toISOString().slice(0, 10)}.csv`);
    notify({
      title: "CSV exported",
      message: `Exported ${source.length} employee record${source.length === 1 ? "" : "s"}.`,
    });
  };

  const levelCounts = useMemo(() => {
    const counts = { All: records.length, Intern: 0, Junior: 0, Mid: 0, Senior: 0 };
    for (const r of records) {
      const lvl = normalizeLevel(r.level);
      if (lvl in counts) counts[lvl] += 1;
    }
    return counts;
  }, [records]);

  const hasActiveFilters = searchQuery.trim() !== "" || levelFilter !== "All";

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Employee Directory
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Search, filter, inspect, and manage your organization&apos;s employee records in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchRecords(true)}
            disabled={isLoading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)] disabled:opacity-50 cursor-pointer"
          >
            <svg
              className={`h-4 w-4 text-[var(--text-secondary)] ${isLoading ? "animate-spin" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99"
              />
            </svg>
            Refresh
          </button>

          <button
            type="button"
            onClick={() => handleExportCsv(false)}
            disabled={filteredAndSorted.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)] disabled:opacity-50 cursor-pointer"
          >
            <svg
              className="h-4 w-4 text-[var(--text-secondary)]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
              />
            </svg>
            Export CSV
          </button>
        </div>
      </div>

      {/* Workforce KPI Cards */}
      <StatsGrid
        records={records}
        filteredCount={filteredAndSorted.length}
        activeLevel={levelFilter}
        onSelectLevel={setLevelFilter}
        isLoading={isLoading}
      />

      {/* Directory Controls & Table/Cards Container */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-xs">
        {/* Search, Filter & View Switcher Toolbar */}
        <search aria-label="Filter employees" className="border-b border-[var(--border-subtle)] p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <label htmlFor="employee-search" className="visually-hidden">
                Search employees by name, position, level, or ID
              </label>
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                  clipRule="evenodd"
                />
              </svg>
              <input
                ref={searchInputRef}
                id="employee-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, position, or ID… (press /)"
                className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-canvas)] pl-9 pr-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-accent)] focus:outline-2 focus:outline-[var(--brand-accent)]/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                  </svg>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Seniority Level Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by seniority level">
                {["All", ...SENIORITY_LEVELS].map((lvl) => {
                  const active = levelFilter === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setLevelFilter(lvl)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                        active
                          ? "bg-[var(--brand-accent)] text-white shadow-xs"
                          : "bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span>{lvl}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[11px] tabular-nums ${
                          active ? "bg-white/20 text-white" : "bg-[var(--surface-card)] text-[var(--text-muted)]"
                        }`}
                      >
                        {levelCounts[lvl] ?? 0}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* View Mode Switcher */}
              <div
                className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-0.5"
                role="group"
                aria-label="View layout"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    viewMode === "table"
                      ? "bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M2 4.75A.75.75 0 012.75 4h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 4.75zm0 5A.75.75 0 012.75 9h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 9.75zm0 5a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Table
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === "cards"}
                  onClick={() => setViewMode("cards")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    viewMode === "cards"
                      ? "bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M4.25 2A2.25 2.25 0 002 4.25v2.5A2.25 2.25 0 004.25 9h2.5A2.25 2.25 0 009 6.75v-2.5A2.25 2.25 0 006.75 2h-2.5zm0 9A2.25 2.25 0 002 13.25v2.5A2.25 2.25 0 004.25 18h2.5A2.25 2.25 0 009 15.75v-2.5A2.25 2.25 0 006.75 11h-2.5zm9-9A2.25 2.25 0 0011 4.25v2.5A2.25 2.25 0 0013.25 9h2.5A2.25 2.25 0 0018 6.75v-2.5A2.25 2.25 0 0015.75 2h-2.5zm0 9A2.25 2.25 0 0011 13.25v2.5A2.25 2.25 0 0013.25 18h2.5A2.25 2.25 0 0018 15.75v-2.5A2.25 2.25 0 0015.75 11h-2.5z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Cards
                </button>
              </div>
            </div>
          </div>
        </search>

        {/* Bulk Selection Bar */}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--brand-accent-soft)] px-4 py-2.5 text-sm">
            <span className="font-medium text-[var(--text-primary)]">
              <span className="tabular-nums font-bold">{selectedIds.size}</span> employee
              {selectedIds.size === 1 ? "" : "s"} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleExportCsv(true)}
                className="inline-flex h-8 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                Export Selected
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() =>
                  setDeleteTarget({
                    type: "bulk",
                    ids: Array.from(selectedIds),
                  })
                }
                className="inline-flex h-8 items-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white transition hover:bg-rose-700 cursor-pointer"
              >
                Delete Selected
              </button>
            </div>
          </div>
        )}

        {/* Screen reader status for table sorting */}
        <div role="status" className="visually-hidden">
          {sortStatusText}
        </div>

        {/* Error Banner */}
        {error && (
          <div className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-[var(--danger-soft)] p-4 text-sm">
            <div>
              <p className="font-semibold text-[var(--danger)]">Unable to fetch employee records</p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {error} — Verify the backend API server is running and reachable.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchRecords(false)}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="divide-y divide-[var(--border-subtle)] p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-3.5 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-[var(--surface-elevated)]" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-36 rounded bg-[var(--surface-elevated)]" />
                    <div className="h-3 w-24 rounded bg-[var(--surface-elevated)]" />
                  </div>
                </div>
                <div className="h-6 w-16 rounded-full bg-[var(--surface-elevated)]" />
              </div>
            ))}
          </div>
        ) : filteredAndSorted.length === 0 ? (
          /* Empty / No Results State */
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface-elevated)] text-[var(--text-muted)]">
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                />
              </svg>
            </div>
            <h2 className="mt-4 text-base font-semibold text-[var(--text-primary)]">
              {hasActiveFilters ? "No matching employees" : "No employee records yet"}
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--text-secondary)]">
              {hasActiveFilters
                ? "Try clearing your search query or switching the seniority filter."
                : "Get started by adding your first team member to the directory."}
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setLevelFilter("All");
                  }}
                  className="inline-flex h-9 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  Clear filters
                </button>
              ) : (
                <Link
                  to="/create"
                  className="inline-flex h-9 items-center rounded-lg bg-[var(--brand-accent)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-accent-hover)]"
                >
                  Create Employee
                </Link>
              )}
            </div>
          </div>
        ) : viewMode === "table" ? (
          /* Sortable Responsive Table */
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={captionId}
            className="employee-table-region"
          >
            <table id={tableId} ref={tableRef} className="employee-table text-sm">
              <caption id={captionId} className="visually-hidden">
                Employee Records
              </caption>
              <thead className="bg-[var(--surface-elevated)]/85 backdrop-blur-sm text-xs uppercase tracking-wider text-[var(--text-muted)]">
                <tr className="border-b border-[var(--border-subtle)]">
                  <th scope="col" className="w-11 px-4 py-3 text-left">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      aria-label="Select all visible employees"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded cursor-pointer"
                    />
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortConfig.key === "name" ? sortConfig.direction : undefined}
                    className="text-left font-semibold"
                  >
                    <button
                      type="button"
                      {...{ commandfor: tableId, command: "--sort" }}
                      data-sort-key="name"
                      onClick={
                        SUPPORTS_INVOKER_COMMANDS
                          ? undefined
                          : () => handleSortByKey("name", "Name")
                      }
                      className="flex w-full items-center gap-1.5 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--brand-accent)] cursor-pointer"
                    >
                      <span>Name</span>
                      <SortIcon />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortConfig.key === "position" ? sortConfig.direction : undefined}
                    className="text-left font-semibold"
                  >
                    <button
                      type="button"
                      {...{ commandfor: tableId, command: "--sort" }}
                      data-sort-key="position"
                      onClick={
                        SUPPORTS_INVOKER_COMMANDS
                          ? undefined
                          : () => handleSortByKey("position", "Position")
                      }
                      className="flex w-full items-center gap-1.5 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--brand-accent)] cursor-pointer"
                    >
                      <span>Position</span>
                      <SortIcon />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={sortConfig.key === "level" ? sortConfig.direction : undefined}
                    className="text-left font-semibold"
                  >
                    <button
                      type="button"
                      {...{ commandfor: tableId, command: "--sort" }}
                      data-sort-key="level"
                      onClick={
                        SUPPORTS_INVOKER_COMMANDS
                          ? undefined
                          : () => handleSortByKey("level", "Level")
                      }
                      className="flex w-full items-center gap-1.5 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--brand-accent)] cursor-pointer"
                    >
                      <span>Level</span>
                      <SortIcon />
                    </button>
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {visibleRecords.map((record) => {
                  const isSelected = selectedIds.has(record._id);
                  const level = normalizeLevel(record.level);
                  return (
                    <tr
                      key={record._id}
                      data-state={isSelected ? "selected" : undefined}
                      className={`transition-colors hover:bg-[var(--surface-hover)] ${
                        isSelected ? "bg-[var(--brand-accent-soft)]/50" : ""
                      }`}
                    >
                      <td className="px-4 py-3.5 align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Select ${record.name}`}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(record._id)}
                          className="h-4 w-4 rounded cursor-pointer"
                        />
                      </td>
                      <td data-label="Name" className="px-4 py-3.5 align-middle">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${getAvatarColorClass(
                              record.name
                            )}`}
                            aria-hidden="true"
                          >
                            {getInitials(record.name)}
                          </span>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setDetailRecord(record)}
                              className="truncate font-semibold text-[var(--text-primary)] hover:text-[var(--brand-accent)] hover:underline text-left cursor-pointer"
                            >
                              {record.name}
                            </button>
                            <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                              #{record._id?.slice(-6)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td data-label="Position" className="px-4 py-3.5 align-middle text-[var(--text-secondary)]">
                        {record.position}
                      </td>
                      <td data-label="Level" className="px-4 py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${getLevelBadgeClasses(
                            level
                          )}`}
                        >
                          {level || "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-middle text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailRecord(record)}
                            className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            Inspect
                          </button>
                          <Link
                            to={`/edit/${record._id}`}
                            className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)]"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ type: "single", record })}
                            className="inline-flex h-8 items-center rounded-lg border border-rose-500/25 bg-[var(--danger-soft)] px-2.5 text-xs font-medium text-[var(--danger)] transition hover:bg-rose-500/15 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* Card Grid View */
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleRecords.map((record) => {
              const isSelected = selectedIds.has(record._id);
              const level = normalizeLevel(record.level);
              return (
                <article
                  key={record._id}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                    isSelected
                      ? "border-[var(--brand-accent)] bg-[var(--brand-accent-soft)]/35"
                      : "border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${getAvatarColorClass(
                            record.name
                          )}`}
                          aria-hidden="true"
                        >
                          {getInitials(record.name)}
                        </span>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setDetailRecord(record)}
                            className="truncate block max-w-full text-left font-semibold text-[var(--text-primary)] hover:text-[var(--brand-accent)] hover:underline cursor-pointer"
                          >
                            {record.name}
                          </button>
                          <p className="truncate text-xs text-[var(--text-secondary)]">{record.position}</p>
                        </div>
                      </div>

                      <input
                        type="checkbox"
                        aria-label={`Select ${record.name}`}
                        checked={isSelected}
                        onChange={() => toggleSelectOne(record._id)}
                        className="h-4 w-4 rounded cursor-pointer"
                      />
                    </div>

                    <div className="mt-4 flex items-center justify-between text-xs">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold ${getLevelBadgeClasses(
                          level
                        )}`}
                      >
                        {level || "—"}
                      </span>
                      <code className="font-mono text-[11px] text-[var(--text-muted)]">
                        #{record._id?.slice(-6)}
                      </code>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
                    <button
                      type="button"
                      onClick={() => setDetailRecord(record)}
                      className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      Inspect
                    </button>
                    <Link
                      to={`/edit/${record._id}`}
                      className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ type: "single", record })}
                      className="inline-flex h-8 items-center rounded-lg border border-rose-500/25 bg-[var(--danger-soft)] px-2.5 text-xs font-medium text-[var(--danger)] hover:bg-rose-500/15 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Pagination Footer */}
        {!isLoading && filteredAndSorted.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-2">
              <label htmlFor="page-size-select" className="text-[var(--text-muted)]">
                Rows per page:
              </label>
              <select
                id="page-size-select"
                value={pageSize}
                onChange={(e) => {
                  const val = e.target.value;
                  setPageSize(val === "all" ? "all" : Number(val));
                }}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-2 py-1 text-xs font-medium text-[var(--text-primary)]"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value="all">All</option>
              </select>
              <span className="tabular-nums">
                Showing{" "}
                <strong className="text-[var(--text-primary)]">
                  {pageSize === "all" ? 1 : (safePage - 1) * pageSize + 1}
                </strong>
                –
                <strong className="text-[var(--text-primary)]">
                  {pageSize === "all"
                    ? filteredAndSorted.length
                    : Math.min(safePage * pageSize, filteredAndSorted.length)}
                </strong>{" "}
                of <strong className="text-[var(--text-primary)]">{filteredAndSorted.length}</strong>
              </span>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] px-2.5 font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-2 tabular-nums">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-8 items-center rounded-lg border border-[var(--border-subtle)] px-2.5 font-medium text-[var(--text-primary)] transition hover:bg-[var(--surface-hover)] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Employee Quick Inspector Modal */}
      <EmployeeDetailDialog
        record={detailRecord}
        onClose={() => setDetailRecord(null)}
        onRequestDelete={(rec) => setDeleteTarget({ type: "single", record: rec })}
      />

      {/* Destructive Delete Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === "bulk"
            ? `Delete ${deleteTarget.ids.length} selected employees?`
            : `Delete ${deleteTarget?.record?.name || "this employee"}?`
        }
        description={
          deleteTarget?.type === "bulk"
            ? "This will permanently remove the selected records from MongoDB Atlas. This action cannot be undone."
            : "This will permanently remove this employee record from MongoDB Atlas. This action cannot be undone."
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}

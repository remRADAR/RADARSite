"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Icon, Notice, Select, cx } from "@/components/admin/studio-ui";
import {
  BULK_ACTION_COPY,
  type BulkAction,
  type BulkActionResponse,
  type BulkActionResult,
} from "@/components/admin/studio-types";

/* ------------------------------------------------------------------ *
 * Confirmation dialog
 *
 * Deliberately a real modal (focus-trapped, Escape to cancel, backdrop
 * click to cancel) rather than a window.confirm, so the editor can read
 * exactly which articles are about to change before committing.
 * ------------------------------------------------------------------ */

export function BulkConfirmDialog({
  action,
  titles,
  busy,
  onCancel,
  onConfirm,
}: {
  action: BulkAction;
  titles: string[];
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const copy = BULK_ACTION_COPY[action];
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [busy, onCancel]);

  const shown = titles.slice(0, 6);
  const remaining = titles.length - shown.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-confirm-title"
        aria-describedby="bulk-confirm-description"
        className="w-full max-w-lg border border-neutral-700 bg-neutral-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-800 px-5 py-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[.22em] text-neutral-500">Confirm bulk action</p>
            <h2 id="bulk-confirm-title" className="mt-1 text-lg font-black uppercase tracking-tight text-neutral-100">
              {copy.confirm}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation"
            className="border border-neutral-700 p-1.5 text-neutral-400 transition hover:border-white hover:text-white disabled:opacity-40"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <p id="bulk-confirm-description" className="text-sm leading-relaxed text-neutral-300">
            You are about to <strong className="text-neutral-100">{copy.verb}</strong>{" "}
            <strong className="text-neutral-100">
              {titles.length} article{titles.length === 1 ? "" : "s"}
            </strong>
            . {copy.description}
          </p>

          <ul className="max-h-44 space-y-1 overflow-y-auto border border-neutral-800 bg-neutral-950 px-3 py-2">
            {shown.map((title, index) => (
              <li key={`${title}-${index}`} className="truncate text-xs text-neutral-300">
                <span className="mr-2 font-mono text-[10px] text-neutral-600">{String(index + 1).padStart(2, "0")}</span>
                {title || "Untitled article"}
              </li>
            ))}
            {remaining > 0 ? (
              <li className="pt-1 font-mono text-[10px] uppercase tracking-widest text-neutral-500">
                and {remaining} more
              </li>
            ) : null}
          </ul>

          {action === "delete" ? (
            <Notice tone="danger" title="This cannot be undone">
              Deleted articles are removed from the library and the public site. Archive instead if you only want to take
              them offline.
            </Notice>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-800 px-5 py-4">
          <Button onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant={copy.tone} onClick={onConfirm} disabled={busy} aria-busy={busy}>
            {busy ? "Working…" : `Yes, ${copy.verb} ${titles.length}`}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Result summary
 * ------------------------------------------------------------------ */

export function BulkResultNotice({
  response,
  onDismiss,
}: {
  response: BulkActionResponse;
  onDismiss: () => void;
}) {
  const copy = BULK_ACTION_COPY[response.action];
  const failures = response.results.filter((item) => !item.ok);
  const successes = response.results.filter((item) => item.ok);
  const tone = response.failed === 0 ? "success" : response.applied === 0 ? "danger" : "warning";

  return (
    <Notice tone={tone} role={response.failed > 0 ? "alert" : "status"}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest">
            {response.applied} {copy.past}
            {response.failed > 0 ? ` · ${response.failed} not changed` : ""}
          </p>
          {successes.length > 0 ? (
            <p className="mt-1 text-xs leading-relaxed">
              {successes
                .slice(0, 3)
                .map((item) => item.title || "Untitled article")
                .join(", ")}
              {successes.length > 3 ? ` and ${successes.length - 3} more` : ""} — done.
            </p>
          ) : null}
          {failures.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {failures.slice(0, 5).map((item: BulkActionResult) => (
                <li key={item.id} className="text-xs leading-relaxed">
                  <span className="font-semibold">{item.title || item.id}</span>: {item.reason || "Could not be changed."}
                </li>
              ))}
              {failures.length > 5 ? (
                <li className="font-mono text-[10px] uppercase tracking-widest">and {failures.length - 5} more</li>
              ) : null}
            </ul>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss result"
          className="shrink-0 border border-white/20 p-1 opacity-70 transition hover:opacity-100"
        >
          <Icon name="close" className="h-3.5 w-3.5" />
        </button>
      </div>
    </Notice>
  );
}

/* ------------------------------------------------------------------ *
 * Selection helpers
 * ------------------------------------------------------------------ */

export function useArticleSelection(visibleIds: string[]) {
  const [raw, setRaw] = useState<Set<string>>(new Set());

  // The selection is DERIVED from what is on screen rather than pruned in an
  // effect: an id that disappears (filter change, page change, refresh) simply
  // stops counting, so a stale selection can never be acted on invisibly and
  // no cascading render is triggered.
  const selected = useMemo(() => {
    const allowed = new Set(visibleIds);
    return new Set([...raw].filter((id) => allowed.has(id)));
  }, [raw, visibleIds]);

  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someSelected = visibleIds.some((id) => selected.has(id)) && !allSelected;

  const toggle = (id: string) =>
    setRaw((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setRaw((current) => {
      if (visibleIds.every((id) => current.has(id))) return new Set();
      return new Set(visibleIds);
    });

  const clear = () => setRaw(new Set());

  return { selected, allSelected, someSelected, toggle, toggleAll, clear, count: selected.size };
}

/* ------------------------------------------------------------------ *
 * Bulk actions bar (WordPress-style: select + Apply above the table)
 * ------------------------------------------------------------------ */

export function BulkActionsBar({
  count,
  action,
  onActionChange,
  onApply,
  onClear,
  busy,
}: {
  count: number;
  action: BulkAction | "";
  onActionChange: (action: BulkAction | "") => void;
  onApply: () => void;
  onClear: () => void;
  busy: boolean;
}) {
  const disabled = count === 0 || !action || busy;
  return (
    <div
      className={cx(
        "flex flex-wrap items-center gap-2 border-b border-neutral-800 px-3 py-2.5 transition",
        count > 0 ? "bg-neutral-800/60" : "bg-neutral-900",
      )}
    >
      <label htmlFor="bulk-action-select" className="sr-only">
        Bulk action
      </label>
      <Select
        id="bulk-action-select"
        value={action}
        onChange={(event) => onActionChange(event.target.value as BulkAction | "")}
        disabled={busy}
        className="w-auto min-w-[11rem] py-1.5 text-xs"
      >
        <option value="">Bulk actions</option>
        <option value="publish">Publish</option>
        <option value="archive">Archive</option>
        <option value="delete">Delete</option>
      </Select>
      <Button size="sm" onClick={onApply} disabled={disabled}>
        Apply
      </Button>
      <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-500" aria-live="polite">
        {count === 0 ? "No articles selected" : `${count} selected`}
      </span>
      {count > 0 ? (
        <Button size="sm" variant="ghost" onClick={onClear} disabled={busy}>
          Clear selection
        </Button>
      ) : null}
      {action ? (
        <span className="ml-auto hidden text-[11px] text-neutral-500 sm:block">{BULK_ACTION_COPY[action].description}</span>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * Checkbox — large hit area, indeterminate support
 * ------------------------------------------------------------------ */

export function RowCheckbox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  label: string;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label className="flex h-9 w-9 cursor-pointer items-center justify-center">
      <input
        ref={ref}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-label={label}
        className="h-4 w-4 cursor-pointer accent-white"
      />
    </label>
  );
}

/** Small helper so the table can show a live count of what is selected. */
export function useSelectedTitles(items: { id: string; title: string }[], selected: Set<string>) {
  return useMemo(
    () => items.filter((item) => selected.has(item.id)).map((item) => item.title || "Untitled article"),
    [items, selected],
  );
}

export function BulkStatusBadge({ action }: { action: BulkAction }) {
  const tone = action === "delete" ? "danger" : action === "publish" ? "success" : "neutral";
  return <Badge tone={tone}>{BULK_ACTION_COPY[action].label}</Badge>;
}

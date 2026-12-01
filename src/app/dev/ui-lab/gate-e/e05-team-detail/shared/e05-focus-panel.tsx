"use client";

import { useRef, useState } from "react";
import { Surface } from "@/components/ui/surface";
import { TouchlineButton } from "@/components/touchline";
import { SectionHeader } from "@/components/ui/section-header";
import { Target, Plus, Check, X, RotateCcw, Pencil } from "lucide-react";
import type { TeamFocusStatus } from "@/lib/coaching/team-focus";
import type { E05TeamFocusRow } from "./e05-fixture-types";

const STATUS_LABELS: Record<TeamFocusStatus, string> = {
  ACTIVE: "Active",
  COMPLETED: "Completed",
  CLOSED: "Closed",
};

const STATUS_COLORS: Record<TeamFocusStatus, string> = {
  ACTIVE: "bg-[var(--accent-subtle)] text-[var(--accent-strong)]",
  COMPLETED: "bg-[var(--success-subtle)] text-[var(--success)]",
  CLOSED: "bg-[var(--surface-muted)] text-[var(--text-muted)]",
};

/** Production's own real server-side constraint (`src/lib/coaching/team-focus.ts:42`), kept
 * here only to make the fixture-local "Add focus" cap truthful, not duplicated business logic
 * being newly invented. */
const MAX_ACTIVE_PER_TEAM = 3;

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

let localIdCounter = 0;
function nextLocalId(): string {
  localIdCounter += 1;
  return `focus-local-${localIdCounter}`;
}

function countActive(rows: E05TeamFocusRow[]): number {
  return rows.filter((f) => f.status === "ACTIVE").length;
}

/**
 * Fixture-safe presentation of Team Focus (mission brief §8). Active focuses first, past
 * focuses behind a disclosure, same visual grammar as production `TeamFocusPanel` — but every
 * mutation here is real local React state, never a call to `createTeamFocusAction` or any other
 * Server Action (brief §8 "Do not call real Team Focus Server Actions... Do not claim
 * fixture-local state changes persist"). The banner below says so explicitly and the component
 * tests assert no network/action call ever fires.
 *
 * The `MAX_ACTIVE_PER_TEAM` cap is enforced for every transition that could increase the active
 * count — create AND reopen (E05-R2 remediation) — mirroring production's own
 * `reopenTeamFocus()` (`src/lib/coaching/team-focus.ts:212-218`), which counts active focuses
 * and throws rather than reopening once the count is already at the cap. Both checks read the
 * latest state via the `setFocuses` updater function, not a captured `activeFocuses` value, so a
 * rejected transition is a true no-op (no `completedAt`/`closedAt` reset) rather than a race.
 */
export function E05FocusPanel({ initialFocuses, referenceTime }: { initialFocuses: E05TeamFocusRow[]; referenceTime: string }) {
  const [focuses, setFocuses] = useState<E05TeamFocusRow[]>(initialFocuses);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newStatement, setNewStatement] = useState("");
  const [newContext, setNewContext] = useState("");
  const [editStatement, setEditStatement] = useState("");
  const [editContext, setEditContext] = useState("");

  // Deterministic fixture-local clock (E05-R2 remediation) — every lifecycle action advances a
  // fixed number of minutes from the fixture's own declared reference time, never `Date.now()`,
  // so repeated runs (and screenshots) produce identical timestamps rather than ones based on
  // real execution time. Not a production clock abstraction — local to this one component.
  const tickRef = useRef(0);
  const nextTimestamp = () => {
    tickRef.current += 1;
    return new Date(new Date(referenceTime).getTime() + tickRef.current * 60_000).toISOString();
  };

  const activeFocuses = focuses.filter((f) => f.status === "ACTIVE");
  const pastFocuses = focuses.filter((f) => f.status !== "ACTIVE");
  const atCap = activeFocuses.length >= MAX_ACTIVE_PER_TEAM;

  const handleCreate = () => {
    const statement = newStatement.trim();
    if (!statement) return;
    setFocuses((prev) => {
      if (countActive(prev) >= MAX_ACTIVE_PER_TEAM) return prev;
      return [
        ...prev,
        {
          id: nextLocalId(),
          statement,
          context: newContext.trim() || null,
          status: "ACTIVE",
          startedAt: nextTimestamp(),
          completedAt: null,
          closedAt: null,
          linkedIntentId: null,
        },
      ];
    });
    setAdding(false);
    setNewStatement("");
    setNewContext("");
  };

  const handleEdit = (focusId: string) => {
    if (!editStatement.trim()) return;
    setFocuses((prev) =>
      prev.map((f) => (f.id === focusId ? { ...f, statement: editStatement.trim(), context: editContext.trim() || null } : f)),
    );
    setEditingId(null);
  };

  const handleComplete = (focusId: string) => {
    const completedAt = nextTimestamp();
    setFocuses((prev) => prev.map((f) => (f.id === focusId ? { ...f, status: "COMPLETED", completedAt } : f)));
  };

  const handleClose = (focusId: string) => {
    const closedAt = nextTimestamp();
    setFocuses((prev) => prev.map((f) => (f.id === focusId ? { ...f, status: "CLOSED", closedAt } : f)));
  };

  /** Rejects the reopen outright (no mutation, no timestamp advanced) once the team is already
   * at the active cap — the exact gap E05-R2 found: this previously had no cap check at all. */
  const handleReopen = (focusId: string) =>
    setFocuses((prev) => {
      if (countActive(prev) >= MAX_ACTIVE_PER_TEAM) return prev;
      return prev.map((f) => (f.id === focusId ? { ...f, status: "ACTIVE", completedAt: null, closedAt: null } : f));
    });

  return (
    <div className="space-y-4" data-testid="e05-focus-panel">
      <Surface variant="subtle" padding="sm">
        <p className="text-xs text-[var(--text-muted)]">
          Local to this candidate — changes here are not saved and do not call any production Team Focus action.
        </p>
      </Surface>

      <div className="flex items-center justify-between">
        <SectionHeader title="Active focus" />
        <TouchlineButton
          size="sm"
          variant="secondary"
          onClick={() => {
            setAdding(true);
            setNewStatement("");
            setNewContext("");
          }}
          disabled={adding || atCap}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add focus
        </TouchlineButton>
      </div>

      {atCap && !adding && (
        <p className="text-xs text-[var(--text-muted)]">Maximum of {MAX_ACTIVE_PER_TEAM} active focuses (matches the production limit).</p>
      )}

      {activeFocuses.length === 0 && !adding && (
        <p className="text-sm text-[var(--text-muted)]">No active focus blocks. Add a focus to track what the team is working on.</p>
      )}

      {adding && (
        <Surface variant="raised" padding="md" className="space-y-3">
          <div>
            <label className="text-sm font-medium" htmlFor="e05-focus-new-statement">
              Statement
            </label>
            <input
              id="e05-focus-new-statement"
              type="text"
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              placeholder="e.g. Build from the back"
              maxLength={300}
              value={newStatement}
              onChange={(e) => setNewStatement(e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium" htmlFor="e05-focus-new-context">
              Context (optional)
            </label>
            <textarea
              id="e05-focus-new-context"
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              placeholder="Why this focus matters right now"
              maxLength={1000}
              rows={2}
              value={newContext}
              onChange={(e) => setNewContext(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <TouchlineButton size="sm" onClick={handleCreate} disabled={!newStatement.trim()}>
              Save
            </TouchlineButton>
            <TouchlineButton size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </TouchlineButton>
          </div>
        </Surface>
      )}

      {activeFocuses.map((focus) => (
        <Surface key={focus.id} variant="raised" padding="md">
          {editingId === focus.id ? (
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium" htmlFor={`e05-focus-edit-statement-${focus.id}`}>
                  Statement
                </label>
                <input
                  id={`e05-focus-edit-statement-${focus.id}`}
                  type="text"
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  maxLength={300}
                  value={editStatement}
                  onChange={(e) => setEditStatement(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium" htmlFor={`e05-focus-edit-context-${focus.id}`}>
                  Context (optional)
                </label>
                <textarea
                  id={`e05-focus-edit-context-${focus.id}`}
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  maxLength={1000}
                  rows={2}
                  value={editContext}
                  onChange={(e) => setEditContext(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                <TouchlineButton size="sm" onClick={() => handleEdit(focus.id)} disabled={!editStatement.trim()}>
                  Save
                </TouchlineButton>
                <TouchlineButton size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                  Cancel
                </TouchlineButton>
              </div>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Target className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span className="font-medium text-sm">{focus.statement}</span>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[focus.status]}`}>
                    {STATUS_LABELS[focus.status]}
                  </span>
                </div>
                {focus.context && <p className="mt-1 text-sm text-[var(--text-muted)]">{focus.context}</p>}
                <p className="mt-1 text-xs text-[var(--text-muted)]">Started {formatDate(focus.startedAt)}</p>
              </div>
              <div className="flex gap-1">
                <TouchlineButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingId(focus.id);
                    setEditStatement(focus.statement);
                    setEditContext(focus.context ?? "");
                  }}
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only">Edit {focus.statement}</span>
                </TouchlineButton>
                <TouchlineButton size="sm" variant="ghost" onClick={() => handleComplete(focus.id)} title="Mark completed">
                  <Check className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  <span className="sr-only">Mark {focus.statement} completed</span>
                </TouchlineButton>
                <TouchlineButton size="sm" variant="ghost" onClick={() => handleClose(focus.id)} title="Close">
                  <X className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                  <span className="sr-only">Close {focus.statement}</span>
                </TouchlineButton>
              </div>
            </div>
          )}
        </Surface>
      ))}

      {pastFocuses.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-sm font-medium text-[var(--text-muted)] hover:text-[var(--foreground)]">
            Past focus ({pastFocuses.length})
          </summary>
          {atCap && (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Reopening is unavailable — already at the maximum of {MAX_ACTIVE_PER_TEAM} active focuses. Complete or close an active focus
              first.
            </p>
          )}
          <div className="mt-2 space-y-2">
            {pastFocuses.map((focus) => (
              <Surface key={focus.id} variant="subtle" padding="sm">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <span className="text-sm">{focus.statement}</span>
                    <span className={`ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[focus.status]}`}>
                      {STATUS_LABELS[focus.status]}
                    </span>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatDate(focus.startedAt)}
                      {focus.completedAt ? ` — completed ${formatDate(focus.completedAt)}` : ""}
                      {focus.closedAt ? ` — closed ${formatDate(focus.closedAt)}` : ""}
                    </p>
                  </div>
                  <TouchlineButton size="sm" variant="ghost" onClick={() => handleReopen(focus.id)} disabled={atCap} title="Reopen">
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only">Reopen {focus.statement}</span>
                  </TouchlineButton>
                </div>
              </Surface>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

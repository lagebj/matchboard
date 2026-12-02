"use client";

import { useId, useMemo, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { validateRuleConfig } from "@/lib/rules/validate-rules";
import { fieldStatus, parseWholeNumberInput } from "../shared/e06-numeric-input";
import { E06_ROTATION_PATH_ROLES } from "../shared/e06-fixture-types";
import type { E06Fixture, E06RotationPath, E06RotationPathRole, E06RuleConfig } from "../shared/e06-fixture-types";

const ROLE_LABELS: Record<E06RotationPathRole, string> = {
  SUPPORT: "Support",
  DEVELOPMENT: "Development",
  BACKFILL: "Squad repair",
};

type PathDraft = {
  fromTeamId: string;
  toTeamId: string;
  role: E06RotationPathRole;
  purpose: string;
  priority: string;
  minimumCount: string;
  targetCount: string;
  maximumCount: string;
  cooldownRounds: string;
};

const EMPTY_PATH_DRAFT: PathDraft = {
  fromTeamId: "",
  toTeamId: "",
  role: "SUPPORT",
  purpose: "",
  priority: "",
  minimumCount: "",
  targetCount: "",
  maximumCount: "",
  cooldownRounds: "",
};

function toOptionalInt(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? parsed : null;
}

/**
 * `GATE-E-W6-E06-RULES-VALID` — "What rules are active, and how can I change them safely?"
 * (brief §9). Reuses the real, unmodified `validateRuleConfig()` for canonical warnings/errors;
 * Save/Cancel only ever touch local React state, never `saveRulesAction()`/`createRotationPathAction()`.
 *
 * Raw-input syntax ("is this text a whole number at all") is checked by `parseWholeNumberInput()`
 * and kept strictly separate from canonical domain validation (PR #866 remediation, E06-R1) — an
 * empty or malformed field must never silently become `0` and reach Save.
 */
export function E06RulesValidView({ fixture }: { fixture: E06Fixture }) {
  const [savedRules, setSavedRules] = useState<E06RuleConfig>(fixture.rules);
  const [minDaysText, setMinDaysText] = useState(String(fixture.rules.minDaysBetweenAnyMatches));
  const [warningText, setWarningText] = useState(String(fixture.rules.warningThreshold));
  const [savedBanner, setSavedBanner] = useState(false);
  const [paths, setPaths] = useState<E06RotationPath[]>(fixture.rotationPaths);
  const [pathDraft, setPathDraft] = useState<PathDraft>(EMPTY_PATH_DRAFT);
  const [pathError, setPathError] = useState<string | null>(null);
  const [pathCreated, setPathCreated] = useState(false);
  const [localPathCounter, setLocalPathCounter] = useState(0);
  const minDaysMessageId = useId();
  const warningMessageId = useId();
  const pathErrorId = useId();

  const minDaysParsed = useMemo(() => parseWholeNumberInput(minDaysText), [minDaysText]);
  const warningParsed = useMemo(() => parseWholeNumberInput(warningText), [warningText]);
  const rawValid = minDaysParsed.valid && warningParsed.valid;
  /**
   * Domain validation runs per field independently of raw-input validity on the *other*
   * field — `validateRuleConfig()` has no cross-field dependency between these two values, so a
   * malformed `minDaysText` must never suppress a real domain error on an otherwise-valid
   * `warningText` (and vice versa). Where a field's raw input is invalid, its last-saved value is
   * substituted here purely so the *other* field's domain check still runs; the invalid field's
   * own status always comes from its raw parse error, never from this substitute value.
   */
  const effectiveRules: E06RuleConfig = {
    ...savedRules,
    minDaysBetweenAnyMatches: minDaysParsed.valid ? minDaysParsed.value : savedRules.minDaysBetweenAnyMatches,
    warningThreshold: warningParsed.valid ? warningParsed.value : savedRules.warningThreshold,
  };
  /**
   * Dirty state must be semantic, not textual: `parseWholeNumberInput()` accepts leading
   * zeros (`"03"` -> `3`), so comparing raw strings against the saved number treated a
   * same-value re-formatting as an edit, and a save of `"004"` (-> `4`) left the raw text
   * unchanged while `savedRules.minDaysBetweenAnyMatches` became `4`, so the stale string
   * comparison kept reporting "dirty" forever after a successful Save (PR #866 remediation,
   * E06-R5). Invalid raw input is always dirty — there is no saved numeric value for it to
   * equal, and it must never be treated as a no-op.
   */
  const dirty =
    !minDaysParsed.valid ||
    !warningParsed.valid ||
    minDaysParsed.value !== savedRules.minDaysBetweenAnyMatches ||
    warningParsed.value !== savedRules.warningThreshold;
  const validation = useMemo(
    () => validateRuleConfig(effectiveRules, { existingPathCount: paths.length }),
    [effectiveRules, paths.length],
  );
  const minDaysStatus = fieldStatus(minDaysParsed, "minDaysBetweenAnyMatches", validation);
  const warningStatus = fieldStatus(warningParsed, "warningThreshold", validation);
  const canSave = rawValid && validation.errors.length === 0 && dirty;
  const draftRules: E06RuleConfig = effectiveRules;

  function handleSave() {
    if (!canSave) return;
    setSavedRules(draftRules);
    // Normalise the displayed text to the committed numeric value (e.g. "004" -> "4") so a
    // successful Save always leaves the input and the saved value describing the same
    // configuration, and `dirty` becomes false immediately rather than staying stuck (E06-R5).
    setMinDaysText(String(draftRules.minDaysBetweenAnyMatches));
    setWarningText(String(draftRules.warningThreshold));
    setSavedBanner(true);
  }

  function handleCancel() {
    setMinDaysText(String(savedRules.minDaysBetweenAnyMatches));
    setWarningText(String(savedRules.warningThreshold));
    setSavedBanner(false);
  }

  /** Any edit to the path draft invalidates a previous Validate/Create result — a stale
   *  "already exists" or "must be different" must never describe a draft the user has since
   *  changed (PR #866 remediation, E06-R2). */
  function updatePathDraft(patch: Partial<PathDraft>) {
    setPathDraft((p) => ({ ...p, ...patch }));
    setPathError(null);
    setPathCreated(false);
  }

  function handleCreatePath(event: React.FormEvent) {
    event.preventDefault();
    setPathCreated(false);
    const { fromTeamId, toTeamId, role, purpose } = pathDraft;

    if (!fromTeamId) return setPathError("Source team is required.");
    if (!toTeamId) return setPathError("Target team is required.");
    if (fromTeamId === toTeamId) return setPathError("Source and target team must be different.");
    if (!E06_ROTATION_PATH_ROLES.includes(role)) return setPathError("Role must be Support, Development, or Squad repair.");
    const duplicate = paths.some((p) => p.fromTeamId === fromTeamId && p.toTeamId === toTeamId && p.role === role);
    if (duplicate) {
      const fromName = fixture.teams.find((t) => t.id === fromTeamId)?.name ?? fromTeamId;
      const toName = fixture.teams.find((t) => t.id === toTeamId)?.name ?? toTeamId;
      return setPathError(`A ${ROLE_LABELS[role]} path from ${fromName} to ${toName} already exists.`);
    }

    const newPath: E06RotationPath = {
      id: `path-w6-local-${localPathCounter + 1}`,
      fromTeamId,
      toTeamId,
      role,
      purpose: purpose.trim() || `${ROLE_LABELS[role]} path`,
      priority: toOptionalInt(pathDraft.priority),
      minimumCount: toOptionalInt(pathDraft.minimumCount),
      targetCount: toOptionalInt(pathDraft.targetCount),
      maximumCount: toOptionalInt(pathDraft.maximumCount),
      cooldownRounds: toOptionalInt(pathDraft.cooldownRounds),
      active: true,
    };
    setLocalPathCounter((c) => c + 1);
    setPaths((prev) => [...prev, newPath]);
    setPathDraft(EMPTY_PATH_DRAFT);
    setPathError(null);
    setPathCreated(true);
  }

  function teamName(id: string): string {
    return fixture.teams.find((t) => t.id === id)?.name ?? id;
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <Surface variant="default" padding="lg">
        <SectionHeader
          eyebrow={`Rules · v${savedRules.version}${dirty ? " · unsaved edit" : ""}`}
          title={savedRules.name}
          description="Minimum spacing and the warning threshold for finalisation review."
        />

        {savedBanner && !dirty && (
          <p className="mt-2 rounded-md border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-3 py-2 text-xs text-[var(--foreground)]">
            Updated in this preview only. No production configuration was changed.
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="flex flex-col gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 p-3 text-sm font-medium text-[var(--foreground)]">
              Min days between matches
              <input
                type="number"
                value={minDaysText}
                aria-invalid={minDaysStatus.kind === "error"}
                aria-describedby={minDaysStatus.kind !== "none" ? minDaysMessageId : undefined}
                onChange={(e) => setMinDaysText(e.target.value)}
                className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-sm font-normal text-[var(--foreground)]"
              />
            </label>
            {minDaysStatus.kind !== "none" && (
              <div id={minDaysMessageId} role={minDaysStatus.kind === "error" ? "alert" : undefined} className="flex flex-col gap-1">
                {minDaysStatus.messages.map((message) => (
                  <p
                    key={message}
                    className={
                      minDaysStatus.kind === "error"
                        ? "rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]"
                        : "rounded-md border border-[var(--warning)]/35 bg-[var(--warning-subtle)] px-3 py-2 text-xs text-[var(--warning)]"
                    }
                  >
                    {minDaysStatus.kind === "warning" && <span className="font-medium">Warning: </span>}
                    {message}
                  </p>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-col gap-1">
            <label className="flex flex-col gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 p-3 text-sm font-medium text-[var(--foreground)]">
              Warning threshold
              <input
                type="number"
                value={warningText}
                aria-invalid={warningStatus.kind === "error"}
                aria-describedby={warningStatus.kind !== "none" ? warningMessageId : undefined}
                onChange={(e) => setWarningText(e.target.value)}
                className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-sm font-normal text-[var(--foreground)]"
              />
            </label>
            {warningStatus.kind !== "none" && (
              <div id={warningMessageId} role={warningStatus.kind === "error" ? "alert" : undefined} className="flex flex-col gap-1">
                {warningStatus.messages.map((message) => (
                  <p
                    key={message}
                    className={
                      warningStatus.kind === "error"
                        ? "rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]"
                        : "rounded-md border border-[var(--warning)]/35 bg-[var(--warning-subtle)] px-3 py-2 text-xs text-[var(--warning)]"
                    }
                  >
                    {warningStatus.kind === "warning" && <span className="font-medium">Warning: </span>}
                    {message}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className="rounded-md bg-[var(--tl-c-accent)] px-4 py-2 text-xs font-medium text-[var(--tl-c-accent-on-fill)] hover:brightness-105 disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={!dirty}
            className="rounded-md border border-[var(--border-soft)] px-4 py-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </Surface>

      <Surface variant="default" padding="lg">
        <SectionHeader eyebrow={`${paths.length} active`} title="Rotation paths" description="Which teams can support, develop, or back-fill which other teams." />
        {paths.length === 0 ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">No rotation paths configured. Players can only be selected for their core team until paths are defined.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {paths.map((path) => (
              <li key={path.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/20 px-3 py-2 text-xs">
                <span className="font-medium text-[var(--foreground)]">{teamName(path.fromTeamId)}</span>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span className="font-medium text-[var(--foreground)]">{teamName(path.toTeamId)}</span>
                <span className="rounded-full bg-[var(--surface-raised)] px-2 py-0.5 text-[var(--text-muted)]">{ROLE_LABELS[path.role]}</span>
                <span className="text-[var(--text-muted)]">{path.purpose}</span>
                {path.id.startsWith("path-w6-local-") && (
                  <span className="rounded-full bg-[var(--accent-subtle)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--foreground)]">Preview-created</span>
                )}
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleCreatePath} className="mt-4 flex flex-col gap-3 rounded-lg border border-dashed border-[var(--border-soft)] p-3">
          <p className="text-xs font-semibold text-[var(--foreground)]">Add rotation path</p>
          {pathError && (
            <p id={pathErrorId} role="alert" className="rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]">{pathError}</p>
          )}
          {pathCreated && (
            <p className="rounded-md border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-3 py-2 text-xs text-[var(--foreground)]">
              Added in this preview only. No production rotation path was created.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
              From team (source)
              <select
                value={pathDraft.fromTeamId}
                aria-invalid={pathError ? true : undefined}
                aria-describedby={pathError ? pathErrorId : undefined}
                onChange={(e) => updatePathDraft({ fromTeamId: e.target.value })}
                className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal"
              >
                <option value="">Select source team</option>
                {fixture.teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
              To team (target)
              <select
                value={pathDraft.toTeamId}
                aria-invalid={pathError ? true : undefined}
                aria-describedby={pathError ? pathErrorId : undefined}
                onChange={(e) => updatePathDraft({ toTeamId: e.target.value })}
                className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal"
              >
                <option value="">Select target team</option>
                {fixture.teams.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
              Role
              <select
                value={pathDraft.role}
                aria-invalid={pathError ? true : undefined}
                aria-describedby={pathError ? pathErrorId : undefined}
                onChange={(e) => updatePathDraft({ role: e.target.value as E06RotationPathRole })}
                className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal"
              >
                {E06_ROTATION_PATH_ROLES.map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
              Purpose
              <input
                type="text"
                value={pathDraft.purpose}
                placeholder="Why this path exists"
                onChange={(e) => updatePathDraft({ purpose: e.target.value })}
                className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal"
              />
            </label>
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer font-medium text-[var(--text-muted)] hover:text-[var(--foreground)]">Priority, counts, and cooldown (optional)</summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-4">
              {([
                ["priority", "Priority"],
                ["minimumCount", "Min count"],
                ["targetCount", "Target count"],
                ["maximumCount", "Max count"],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex flex-col gap-1 font-medium text-[var(--foreground)]">
                  {label}
                  <input
                    type="number"
                    min={0}
                    value={pathDraft[key]}
                    onChange={(e) => updatePathDraft({ [key]: e.target.value })}
                    className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 font-normal"
                  />
                </label>
              ))}
              <label className="flex flex-col gap-1 font-medium text-[var(--foreground)]">
                Cooldown rounds
                <input
                  type="number"
                  min={0}
                  value={pathDraft.cooldownRounds}
                  onChange={(e) => updatePathDraft({ cooldownRounds: e.target.value })}
                  className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 font-normal"
                />
              </label>
            </div>
          </details>
          <div className="flex">
            <button type="submit" className="inline-flex items-center gap-1 rounded-md bg-[var(--tl-c-accent)] px-4 py-2 text-xs font-medium text-[var(--tl-c-accent-on-fill)] hover:brightness-105">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Create rotation path
            </button>
          </div>
        </form>
      </Surface>
    </div>
  );
}

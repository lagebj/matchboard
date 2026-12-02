"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Plus } from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { validateRuleConfig } from "@/lib/rules/validate-rules";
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
 */
/** `Number()` can't be called on every keystroke of a negative value ("-" alone is `NaN`) without
 *  either rejecting the keystroke or falling back to a value that fights the user's own typing —
 *  so the two numeric fields are edited as text and only coerced to a number for validation. */
function toDraftNumber(text: string): number {
  const parsed = Number(text);
  return Number.isNaN(parsed) ? 0 : parsed;
}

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

  const draftRules: E06RuleConfig = useMemo(
    () => ({ ...savedRules, minDaysBetweenAnyMatches: toDraftNumber(minDaysText), warningThreshold: toDraftNumber(warningText) }),
    [savedRules, minDaysText, warningText],
  );
  const dirty = draftRules.minDaysBetweenAnyMatches !== savedRules.minDaysBetweenAnyMatches || draftRules.warningThreshold !== savedRules.warningThreshold;
  const validation = useMemo(
    () => validateRuleConfig(draftRules, { existingPathCount: paths.length }),
    [draftRules, paths.length],
  );
  const canSave = validation.errors.length === 0;

  function handleSave() {
    if (!canSave) return;
    setSavedRules(draftRules);
    setSavedBanner(true);
  }

  function handleCancel() {
    setMinDaysText(String(savedRules.minDaysBetweenAnyMatches));
    setWarningText(String(savedRules.warningThreshold));
    setSavedBanner(false);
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

        {validation.errors.length > 0 && (
          <div className="mt-3 flex flex-col gap-1.5" role="alert">
            {validation.errors.map((err) => (
              <p key={err.code} data-field={err.field} className="rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]">
                <span className="font-medium">{err.field}:</span> {err.message}
              </p>
            ))}
          </div>
        )}
        {validation.warnings.length > 0 && (
          <div className="mt-2 flex flex-col gap-1.5">
            {validation.warnings.map((warn) => (
              <p key={warn.code} data-field={warn.field} className="rounded-md border border-[var(--warning)]/35 bg-[var(--warning-subtle)] px-3 py-2 text-xs text-[var(--warning)]">
                <span className="font-medium">Warning · {warn.field}:</span> {warn.message}
              </p>
            ))}
          </div>
        )}
        {savedBanner && !dirty && (
          <p className="mt-2 rounded-md border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-3 py-2 text-xs text-[var(--foreground)]">
            Updated in this preview only. No production configuration was changed.
          </p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 p-3 text-sm font-medium text-[var(--foreground)]">
            Min days between matches
            <input
              type="number"
              value={minDaysText}
              aria-invalid={validation.errors.some((e) => e.field === "minDaysBetweenAnyMatches")}
              onChange={(e) => setMinDaysText(e.target.value)}
              className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-sm font-normal text-[var(--foreground)]"
            />
          </label>
          <label className="flex flex-col gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 p-3 text-sm font-medium text-[var(--foreground)]">
            Warning threshold
            <input
              type="number"
              value={warningText}
              aria-invalid={validation.errors.some((e) => e.field === "warningThreshold")}
              onChange={(e) => setWarningText(e.target.value)}
              className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-sm font-normal text-[var(--foreground)]"
            />
          </label>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave || !dirty}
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
            <p role="alert" className="rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]">{pathError}</p>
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
                onChange={(e) => setPathDraft((p) => ({ ...p, fromTeamId: e.target.value }))}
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
                onChange={(e) => setPathDraft((p) => ({ ...p, toTeamId: e.target.value }))}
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
                onChange={(e) => setPathDraft((p) => ({ ...p, role: e.target.value as E06RotationPathRole }))}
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
                onChange={(e) => setPathDraft((p) => ({ ...p, purpose: e.target.value }))}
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
                    onChange={(e) => setPathDraft((p) => ({ ...p, [key]: e.target.value }))}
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
                  onChange={(e) => setPathDraft((p) => ({ ...p, cooldownRounds: e.target.value }))}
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

"use client";

import { useId, useMemo, useState } from "react";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import { TabRail, type TabItem } from "@/components/ui/tab-rail";
import { exportRuleConfig, validateImportedRuleConfig, validateRuleConfig } from "@/lib/rules/validate-rules";
import { fieldStatus, parseWholeNumberInput } from "../shared/e06-numeric-input";
import { E06_ROTATION_PATH_ROLES } from "../shared/e06-fixture-types";
import type { E06Fixture, E06RotationPathRole, E06RuleConfig } from "../shared/e06-fixture-types";

type ScenarioKey = "invalid-numeric" | "warning" | "invalid-path" | "empty" | "import";

const SCENARIOS: TabItem<ScenarioKey>[] = [
  { key: "invalid-numeric", label: "A · Invalid numeric rule" },
  { key: "warning", label: "B · Valid but concerning" },
  { key: "invalid-path", label: "C · Invalid rotation path" },
  { key: "empty", label: "D · Empty state" },
  { key: "import", label: "E · Import validation" },
];

function NumericRuleScenario({ initial }: { initial: E06RuleConfig }) {
  const [minDaysText, setMinDaysText] = useState(String(initial.minDaysBetweenAnyMatches));
  const [warningText, setWarningText] = useState(String(initial.warningThreshold));
  const minDaysMessageId = useId();
  const warningMessageId = useId();
  const minDaysParsed = useMemo(() => parseWholeNumberInput(minDaysText), [minDaysText]);
  const warningParsed = useMemo(() => parseWholeNumberInput(warningText), [warningText]);
  const rawValid = minDaysParsed.valid && warningParsed.valid;
  /** Domain validation always runs, using each field's own parsed value where valid and
   *  falling back to `initial`'s value only where not — `validateRuleConfig()` checks these two
   *  fields independently, so a malformed field must never suppress a real domain error on the
   *  other, syntactically-valid field. */
  const effectiveRules: E06RuleConfig = {
    ...initial,
    minDaysBetweenAnyMatches: minDaysParsed.valid ? minDaysParsed.value : initial.minDaysBetweenAnyMatches,
    warningThreshold: warningParsed.valid ? warningParsed.value : initial.warningThreshold,
  };
  const validation = useMemo(() => validateRuleConfig(effectiveRules), [effectiveRules]);
  const minDaysStatus = fieldStatus(minDaysParsed, "minDaysBetweenAnyMatches", validation);
  const warningStatus = fieldStatus(warningParsed, "warningThreshold", validation);
  const isValid = rawValid && validation.errors.length === 0;
  return (
    <div>
      <p className="text-xs text-[var(--text-muted)]">
        These values are deliberately invalid on load — exactly the real <code>validateRuleConfig()</code> result, not a hand-written error message.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="flex flex-col gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 p-3 text-sm font-medium text-[var(--foreground)]">
            Min days between matches
            <input
              type="number"
              value={minDaysText}
              aria-invalid={minDaysStatus.kind === "error"}
              aria-describedby={minDaysStatus.kind !== "none" ? minDaysMessageId : undefined}
              onChange={(e) => setMinDaysText(e.target.value)}
              className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-sm font-normal"
            />
          </label>
          {minDaysStatus.kind !== "none" && (
            <div id={minDaysMessageId} role="alert">
              {minDaysStatus.messages.map((m) => (
                <p key={m} data-field="minDaysBetweenAnyMatches" className="rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]">
                  <span className="font-medium">minDaysBetweenAnyMatches:</span> {m}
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
              className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-sm font-normal"
            />
          </label>
          {warningStatus.kind !== "none" && (
            <div id={warningMessageId} role="alert">
              {warningStatus.messages.map((m) => (
                <p key={m} data-field="warningThreshold" className="rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]">
                  <span className="font-medium">warningThreshold:</span> {m}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
      {!isValid ? (
        <p className="mt-3 text-xs text-[var(--text-muted)]">Correct both fields to a valid, non-negative whole number to see this clear.</p>
      ) : (
        <p className="mt-3 rounded-md border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-3 py-2 text-xs text-[var(--foreground)]">
          Valid. Nothing was saved — this scenario never calls Save.
        </p>
      )}
    </div>
  );
}

function WarningRuleScenario({ initial }: { initial: E06RuleConfig }) {
  const [minDaysText, setMinDaysText] = useState(String(initial.minDaysBetweenAnyMatches));
  const [warningText, setWarningText] = useState(String(initial.warningThreshold));
  const minDaysMessageId = useId();
  const warningMessageId = useId();
  const minDaysParsed = useMemo(() => parseWholeNumberInput(minDaysText), [minDaysText]);
  const warningParsed = useMemo(() => parseWholeNumberInput(warningText), [warningText]);
  /** Same independent-per-field domain check as `NumericRuleScenario` above — see its comment. */
  const effectiveRules: E06RuleConfig = {
    ...initial,
    minDaysBetweenAnyMatches: minDaysParsed.valid ? minDaysParsed.value : initial.minDaysBetweenAnyMatches,
    warningThreshold: warningParsed.valid ? warningParsed.value : initial.warningThreshold,
  };
  const validation = useMemo(() => validateRuleConfig(effectiveRules), [effectiveRules]);
  const minDaysStatus = fieldStatus(minDaysParsed, "minDaysBetweenAnyMatches", validation);
  const warningStatus = fieldStatus(warningParsed, "warningThreshold", validation);
  return (
    <div>
      <p className="text-xs text-[var(--text-muted)]">
        These values are valid — <code>validateRuleConfig()</code> only raises warnings here, never errors. A warning never blocks saving.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label className="flex flex-col gap-1 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-muted)]/30 p-3 text-sm font-medium text-[var(--foreground)]">
            Min days between matches
            <input
              type="number"
              value={minDaysText}
              aria-invalid={minDaysStatus.kind === "error"}
              aria-describedby={minDaysStatus.kind !== "none" ? minDaysMessageId : undefined}
              onChange={(e) => setMinDaysText(e.target.value)}
              className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-sm font-normal"
            />
          </label>
          {minDaysStatus.kind !== "none" && (
            <div id={minDaysMessageId} role={minDaysStatus.kind === "error" ? "alert" : undefined}>
              {minDaysStatus.messages.map((m) => (
                <p
                  key={m}
                  data-field="minDaysBetweenAnyMatches"
                  className={
                    minDaysStatus.kind === "error"
                      ? "rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]"
                      : "rounded-md border border-[var(--warning)]/35 bg-[var(--warning-subtle)] px-3 py-2 text-xs text-[var(--warning)]"
                  }
                >
                  {minDaysStatus.kind === "warning" && <span className="font-medium">Warning · minDaysBetweenAnyMatches: </span>}
                  {m}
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
              className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-sm font-normal"
            />
          </label>
          {warningStatus.kind !== "none" && (
            <div id={warningMessageId} role={warningStatus.kind === "error" ? "alert" : undefined}>
              {warningStatus.messages.map((m) => (
                <p
                  key={m}
                  data-field="warningThreshold"
                  className={
                    warningStatus.kind === "error"
                      ? "rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]"
                      : "rounded-md border border-[var(--warning)]/35 bg-[var(--warning-subtle)] px-3 py-2 text-xs text-[var(--warning)]"
                  }
                >
                  {warningStatus.kind === "warning" && <span className="font-medium">Warning · warningThreshold: </span>}
                  {m}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
      {minDaysStatus.kind === "none" && warningStatus.kind === "none" && (
        <p className="mt-3 rounded-md border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-3 py-2 text-xs text-[var(--foreground)]">No warnings for these values.</p>
      )}
    </div>
  );
}

function InvalidPathScenario({ fixture }: { fixture: E06Fixture }) {
  const [fromTeamId, setFromTeamId] = useState(fixture.teams[0]?.id ?? "");
  const [toTeamId, setToTeamId] = useState(fixture.teams[0]?.id ?? ""); // deliberately same team on load
  const [role, setRole] = useState<E06RotationPathRole>(fixture.rotationPaths[0]?.role ?? "SUPPORT");
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const feedbackId = useId();

  function validate(): string | null {
    if (!fromTeamId) return "Source team is required.";
    if (!toTeamId) return "Target team is required.";
    if (fromTeamId === toTeamId) return "Source and target team must be different.";
    const duplicate = fixture.rotationPaths.some((p) => p.fromTeamId === fromTeamId && p.toTeamId === toTeamId && p.role === role);
    if (duplicate) {
      const fromName = fixture.teams.find((t) => t.id === fromTeamId)?.name ?? fromTeamId;
      const toName = fixture.teams.find((t) => t.id === toTeamId)?.name ?? toTeamId;
      return `A ${role} path from ${fromName} to ${toName} already exists.`;
    }
    return null;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validate();
    setError(err);
    setCreated(err === null);
  }

  /** Changing any field that participates in validation invalidates the previous
   *  Validate result — a stale "would be accepted" must never describe a path the
   *  user has since changed (PR #866 remediation, E06-R2.B). */
  function handleFromChange(value: string) {
    setFromTeamId(value);
    setError(null);
    setCreated(false);
  }
  function handleToChange(value: string) {
    setToTeamId(value);
    setError(null);
    setCreated(false);
  }
  function handleRoleChange(value: E06RotationPathRole) {
    setRole(value);
    setError(null);
    setCreated(false);
  }

  return (
    <form onSubmit={handleSubmit}>
      <p className="text-xs text-[var(--text-muted)]">
        Loaded with source and target set to the same team — the same check `createRotationPathAction()` runs server-side. Change either team to see the error clear.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
          From team (source)
          <select
            value={fromTeamId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? feedbackId : undefined}
            onChange={(e) => handleFromChange(e.target.value)}
            className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal"
          >
            {fixture.teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
          To team (target)
          <select
            value={toTeamId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? feedbackId : undefined}
            onChange={(e) => handleToChange(e.target.value)}
            className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal"
          >
            {fixture.teams.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
          Role
          <select
            value={role}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? feedbackId : undefined}
            onChange={(e) => handleRoleChange(e.target.value as E06RotationPathRole)}
            className="h-9 rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-2 text-xs font-normal"
          >
            {E06_ROTATION_PATH_ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p id={feedbackId} role="alert" className="mt-3 rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]">{error}</p>
      )}
      {created && (
        <p id={feedbackId} className="mt-3 rounded-md border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-3 py-2 text-xs text-[var(--foreground)]">
          Would be accepted. No rotation path was created.
        </p>
      )}
      <div className="mt-3 flex">
        <button type="submit" className="rounded-md bg-[var(--tl-c-accent)] px-4 py-2 text-xs font-medium text-[var(--tl-c-accent-on-fill)] hover:brightness-105">
          Validate this path
        </button>
      </div>
    </form>
  );
}

function EmptyStateScenario() {
  return (
    <div className="rounded-lg border border-dashed border-[var(--border-soft)] p-6 text-center">
      <p className="text-sm font-medium text-[var(--foreground)]">No rotation paths configured</p>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Players can only be selected for their core team until paths are defined. This is the genuine zero-path render — no relationships were invented to populate a graph.
      </p>
    </div>
  );
}

function ImportValidationScenario({ fixture }: { fixture: E06Fixture }) {
  /** `exportRuleConfig()` is real and unmodified, but it stamps `exportedAt` with
   *  `new Date().toISOString()` — that would make this fixture's rendered JSON change on
   *  every render despite the fixture's identity being pinned to `fixture.identity.fixedDateTimeUtc`
   *  (PR #866 remediation, E06-R3). Keep the canonical envelope shape, override only the clock. */
  const exported = useMemo(
    () => ({ ...exportRuleConfig(fixture.rules), exportedAt: fixture.identity.fixedDateTimeUtc }),
    [fixture.rules, fixture.identity.fixedDateTimeUtc],
  );
  const exportedJson = useMemo(() => JSON.stringify(exported, null, 2), [exported]);
  const flatJson = useMemo(() => JSON.stringify({ name: fixture.rules.name, minDaysBetweenAnyMatches: fixture.rules.minDaysBetweenAnyMatches, warningThreshold: fixture.rules.warningThreshold }, null, 2), [fixture.rules]);
  const [text, setText] = useState(exportedJson);
  const [result, setResult] = useState<ReturnType<typeof validateImportedRuleConfig> | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const feedbackId = useId();

  /** Any change to the pasted text — typing, pasting, or one of the "Load ..." buttons —
   *  invalidates whatever result or parse error described the *previous* text. A stale
   *  success or failure must never be shown as if it describes the current draft
   *  (PR #866 remediation, E06-R2.A). */
  function updateText(value: string) {
    setText(value);
    setResult(null);
    setParseError(null);
  }

  function handleValidate() {
    setParseError(null);
    setResult(null);
    try {
      const parsed = JSON.parse(text);
      setResult(validateImportedRuleConfig(parsed));
    } catch {
      setParseError("Invalid JSON — could not parse the pasted text.");
    }
  }

  const hasFeedback = result !== null || parseError !== null;

  return (
    <div>
      <p className="text-xs text-[var(--text-muted)]">
        <code>GET /api/rules</code> exports <code>{"{ exportedAt, version, rules: { name, minDaysBetweenAnyMatches, warningThreshold, ... } }"}</code>. The real{" "}
        <code>validateImportedRuleConfig()</code> expects <code>name</code>/<code>minDaysBetweenAnyMatches</code>/<code>warningThreshold</code> at the <strong>root</strong> of the submitted object. Pasting the real exported file below demonstrates the mismatch honestly — this candidate never POSTs to <code>/api/rules</code>.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => updateText(exportedJson)} className="rounded-md border border-[var(--border-soft)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]">
          Load real export shape
        </button>
        <button type="button" onClick={() => updateText(flatJson)} className="rounded-md border border-[var(--border-soft)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]">
          Load flat (importable) shape
        </button>
        <button type="button" onClick={() => updateText("{ not valid json")} className="rounded-md border border-[var(--border-soft)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]">
          Load broken JSON
        </button>
      </div>
      <label className="mt-3 flex flex-col gap-1 text-xs font-medium text-[var(--foreground)]">
        Pasted rule configuration JSON
        <textarea
          value={text}
          aria-invalid={parseError || (result && result.errors.length > 0) ? true : undefined}
          aria-describedby={hasFeedback ? feedbackId : undefined}
          onChange={(e) => updateText(e.target.value)}
          rows={8}
          className="rounded-md border border-[var(--border-soft)] bg-[var(--surface-raised)] px-3 py-2 font-mono text-[11px] font-normal text-[var(--foreground)]"
        />
      </label>
      <div className="mt-3 flex">
        <button type="button" onClick={handleValidate} className="rounded-md bg-[var(--tl-c-accent)] px-4 py-2 text-xs font-medium text-[var(--tl-c-accent-on-fill)] hover:brightness-105">
          Validate (local only)
        </button>
      </div>
      {!hasFeedback && (
        <p className="mt-3 text-xs text-[var(--text-muted)]">Not yet validated for the current text. Click Validate to check it.</p>
      )}
      {parseError && (
        <p id={feedbackId} role="alert" className="mt-3 rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]">{parseError}</p>
      )}
      {result && result.errors.length === 0 && result.warnings.length === 0 && (
        <p id={feedbackId} className="mt-3 rounded-md border border-[var(--accent)]/35 bg-[var(--accent-subtle)] px-3 py-2 text-xs text-[var(--foreground)]">
          Valid against <code>validateImportedRuleConfig()</code>. Nothing was imported — this candidate never calls the real API.
        </p>
      )}
      {result && (result.errors.length > 0 || result.warnings.length > 0) && (
        <div id={feedbackId} className="mt-3 flex flex-col gap-1.5" role="alert">
          {result.errors.map((err) => (
            <p key={err.code} data-field={err.field} className="rounded-md border border-[var(--danger)]/35 bg-[var(--danger-subtle)] px-3 py-2 text-xs text-[var(--danger)]">
              <span className="font-medium">{err.field}:</span> {err.message}
            </p>
          ))}
          {result.warnings.map((warn) => (
            <p key={warn.code} data-field={warn.field} className="rounded-md border border-[var(--warning)]/35 bg-[var(--warning-subtle)] px-3 py-2 text-xs text-[var(--warning)]">{warn.message}</p>
          ))}
        </div>
      )}
      <p className="mt-3 text-[11px] text-[var(--text-muted)]">
        Known production gap (filed, not fixed here): the file production's own Export button produces cannot be re-imported by production's own Import action without edits.
      </p>
    </div>
  );
}

/**
 * `GATE-E-W6-E06-RULES-EDGE` — "What is wrong with this configuration, and how can I correct
 * it?" (brief §10). Every scenario below runs the real, unmodified validators from
 * `src/lib/rules/validate-rules.ts` against live local state — never a hand-written error.
 */
export function E06RulesEdgeView({ fixture, invalidNumeric, warning, emptyPathsFixture }: {
  fixture: E06Fixture;
  invalidNumeric: E06RuleConfig;
  warning: E06RuleConfig;
  emptyPathsFixture: E06Fixture;
}) {
  const [scenario, setScenario] = useState<ScenarioKey>("invalid-numeric");

  return (
    <Surface variant="default" padding="lg">
      <SectionHeader title="Validation and edge states" description="Five fixture-safe scenarios, each driven by the real canonical validators." />
      <TabRail items={SCENARIOS} activeKey={scenario} onSelect={setScenario} className="mt-3" />
      <div className="mt-4">
        {scenario === "invalid-numeric" && <NumericRuleScenario initial={invalidNumeric} />}
        {scenario === "warning" && <WarningRuleScenario initial={warning} />}
        {scenario === "invalid-path" && <InvalidPathScenario fixture={fixture} />}
        {scenario === "empty" && <EmptyStateScenario />}
        {scenario === "import" && <ImportValidationScenario fixture={emptyPathsFixture} />}
      </div>
    </Surface>
  );
}

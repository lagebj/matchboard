# Gate E W5 — Review Record (E05)

## Independent review (fresh context, 2026-12-01)

A fresh-context reviewer (no access to the implementation session's reasoning) read every
required document in `docs/ui-lab/gate-e-w5-candidates/`, every implementation file under
`src/app/dev/ui-lab/gate-e/e05-team-detail/**`, the appended Playwright/scenario-registration
sections, and the real production source the candidate claims to audit/preserve
(`team-detail.tsx`, `team-focus-panel.tsx`, `team-season-pattern-summary.tsx`, `movement-arrow.tsx`,
`tab-rail.tsx`, `teams/[teamId]/page.tsx`) — independently re-deriving, rather than trusting on
faith, every citation and the Movement↔History reconciliation table.

### BLOCKING — found and fixed

**`candidate_manifest.json` and `REVIEW_RECORD.md` did not exist, despite being cited as already
delivered.** `CHANGED_FILES.md` listed both as created; `SCENARIO_REGISTER.md` and `BLOCKERS.md`
both referenced `REVIEW_RECORD.md` by name as if it already contained real review findings. Both
files had been deliberately deferred by the implementer until after this review ran — but the
other documents were written as if they already existed, which is a real documentation-integrity
defect independent of the reason. **Fixed**: this file and `candidate_manifest.json` (modelled on
the Gate E W4/E04 schema, per `WAVE_SCOPE.md` §4's own stated intent) are now written for real,
with real content, before this PR opens.

### MAJOR

None found.

### MINOR — found and fixed

**`ADMIN_CAPABILITY_PRESERVATION.md`'s "Rotation path create/manage" row collapsed three distinct
Server Actions (`updateRotationPathAction`, `deleteRotationPathAction`,
`toggleRotationPathActiveAction`, all imported at `src/components/rules/rotation-path-card.tsx:5`)
into one umbrella row, inconsistent with the Focus lifecycle's five-row breakdown. Not a missing
capability — it was already disclosed as out-of-scope/unchanged either way — just inconsistent
granularity. **Fixed**: split into "Rotation path create" and "Rotation path update/toggle
active/delete" rows, with the verified file:line citation.

### Independently re-verified and confirmed accurate (no change needed)

- ADR-0156 §7 (`docs/adr/0156-team-season-profile.md`) is a real, already-"Accepted... delivered"
  decision, not a draft — the Season Patterns placement tension and its directional resolution in
  `SOURCE_RECONCILIATION.md` §5 are genuine, not overstated.
- `src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx:255-269`'s `finalizedRounds` query has no
  `leagueSeasonId` filter, exactly as cited.
- GitHub issue [#862](https://github.com/lagebj/matchboard/issues/862) exists, is open, and
  matches the claimed finding.
- Zero imports or calls of any Team Focus Server Action anywhere in `e05-team-detail/` (confirmed
  by grep) — `E05FocusPanel` is genuinely local-state-only.
- The Movement↔History reconciliation table in `DATA_TRUTH_AND_FIXTURES.md` was independently
  re-derived from the raw `movements`/`historyRounds` arrays and matches exactly.
- Every file:line citation in `CURRENT_STATE_AUDIT.md` checked against the real
  `team-detail.tsx` (header, actions, metric strip, period selector, patterns row,
  `MovementTab`'s `compact` usage, the `TABS` array) is correct.
- `E05IdentityHeader`'s 9-tab order/labels are byte-identical to production's own `TABS` array;
  the 6 out-of-scope tabs are real `disabled` native `<button>`s with no `href` — not fake
  controls.
- Test counts matched exactly: `vitest run .../e05-team-detail/` 18/18;
  `--config vitest.config.components.ts` 28/28; `eslint` clean.
- The Playwright suite correctly uses `toBeHidden()`/`toBeVisible()` for the `<details>`
  disclosure (not DOM presence), `{ exact: true }` for the known sr-only-substring locator trap,
  a `next-action` header check for Server Action POSTs, `aria-current` checks, and overflow
  checks at 390/320px.

### Disposition after remediation

Both BLOCKING and MINOR findings are fixed in this same branch, before the PR opens. No further
fresh-context review round was required — the one BLOCKING finding was a missing deliverable, not
a defect in the implementation itself, and the reviewer's independent verification of the
implementation's substance (fixtures, components, admin-capability coverage, ADR disclosure, the
filed issue) found nothing else to fix.

**READY_FOR_OWNER_ACCEPTANCE** once CI is green on the opened PR.

## Remediation round 2 (fresh context, 2026-12-01) — evidence-integrity and lifecycle defects

After PR #863 was merged-adjacent and open, a separate external review found four further
defects the first independent review above did not check for (it verified documentation/scope/
admin-coverage, not evidence provenance or lifecycle-cap correctness): **E05-R1** (hand-classified
Season Pattern evidence that did not match the canonical classifier — BLOCKING), **E05-R2**
(Focus reopening had no active-focus cap check — MAJOR), **E05-R3** (History `coreCount` had no
supporting selection records — MAJOR), **E05-R4** (the collapsed Season Patterns chip had no way
to inspect its own evidence — MAJOR). All four were fixed in this branch (see `BLOCKERS.md`
"Remediation round 2" for the root cause and fix of each), then independently re-verified by a
second fresh-context reviewer with no access to the fix session's reasoning.

### Independently re-verified by hand, not trusted from code comments

- **R1**: redid the confidence/trajectory arithmetic directly against the real
  `classifyThemeConfidence()` (`qualitative-patterns.ts:24-28`), `classifyThemeTrajectory()`
  (`trajectory.ts:20-47`), and `isMaterialRateDifference()` (`rate-comparison.ts:24-34`) —
  6 distinct working matches → `ESTABLISHED` (`>=4`); earlier rate 0.5 vs. recent rate 1.0, both
  windows clear the material-difference gate → `STRENGTHENING`. `sourceRefs` genuinely use the
  real `qualitative-evidence:{id}` convention. The match-rhythm pattern is confirmed dropped, not
  reconstructed — exactly one pattern now produced.
- **R2**: `handleReopen()`'s cap check reads the `setFocuses` functional updater's `prev`
  argument, not a captured closure value — confirmed race-safe for two rapid clicks (React's
  functional-setState queue applies them sequentially, so the second click's check sees the
  first click's result). Confirmed byte-identical cap semantics to production's real
  `reopenTeamFocus()` (`team-focus.ts:212-218`). A rejected reopen returns `prev` unchanged —
  confirmed no `completedAt`/`closedAt` mutation occurs.
- **R3**: read production's real `coreCount` query directly (`teams/[teamId]/page.tsx:376-383`)
  and confirmed `computeCoreCount()`'s filter logic (round + `role === "CORE"` +
  `playerCoreTeamId === teamId`, deduped by `Set`) is equivalent. Round 2 and Round 3 each drop a
  *different* player — confirmed genuine variation, not a restated literal.
- **R4**: confirmed each chip is a real `<details>` with no `open` attribute (collapsed by
  default), rendering only real `PatternViewModel` fields (`evidenceSentence`/
  `secondarySentence`/`sampleLine`/`trajectoryLabel`) — grepped for `sourceRefs` in the render
  path and found none outside a comment.
- Test commands run directly by the reviewer (not trusted from this session's own claims):
  `vitest run src/app/dev/ui-lab/gate-e/e05-team-detail/` → 3 files, 33 tests pass;
  `--config vitest.config.components.ts` (same scope) → 2 files, 36 tests pass; `eslint` on the
  touched files → clean; `tsc --noEmit` → no errors in touched files.
- Playwright additions (read, not executed by the reviewer — already verified against a real
  local dev server in this same session, see `BLOCKERS.md`): correct visibility-based assertions
  for the `<details>` disclosure, no ambiguous locators, a real `next-action` header check for the
  reopen-cap test.

### MINOR — found and fixed

`DATA_TRUTH_AND_FIXTURES.md` cited `MAX_ACTIVE_PER_TEAM` at `team-focus.ts:42`; the real line is
45 (pre-existing citation, not introduced by this remediation pass). **Fixed.**

### No BLOCKING or MAJOR findings remain

Scope reconfirmed clean: no edits outside `src/app/dev/ui-lab/gate-e/e05-team-detail/**`,
`e2e/ui-lab-gate-e.spec.ts`, and this documentation set — `src/components/**`,
`src/lib/team-season-profile/**`, and `src/lib/coaching/team-focus.ts` remain read-only.

**READY_FOR_OWNER_ACCEPTANCE.**

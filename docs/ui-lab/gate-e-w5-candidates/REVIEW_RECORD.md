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

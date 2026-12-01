# Gate E W5 — Changed Files (E05)

Verbatim from `git status --short` on this branch (`feat/gate-e-w5-team-detail`) against `main`.

## New documentation (this directory)

- `docs/ui-lab/gate-e-w5-candidates/SOURCE_RECONCILIATION.md`
- `docs/ui-lab/gate-e-w5-candidates/CURRENT_STATE_AUDIT.md`
- `docs/ui-lab/gate-e-w5-candidates/ADMIN_CAPABILITY_PRESERVATION.md`
- `docs/ui-lab/gate-e-w5-candidates/WAVE_SCOPE.md`
- `docs/ui-lab/gate-e-w5-candidates/SCENARIO_REGISTER.md`
- `docs/ui-lab/gate-e-w5-candidates/DATA_TRUTH_AND_FIXTURES.md`
- `docs/ui-lab/gate-e-w5-candidates/INTERACTION_AND_STATE_AUDIT.md`
- `docs/ui-lab/gate-e-w5-candidates/VISUAL_VS_CURRENT.md`
- `docs/ui-lab/gate-e-w5-candidates/CHANGED_FILES.md` (this file)
- `docs/ui-lab/gate-e-w5-candidates/REVIEW_RECORD.md`
- `docs/ui-lab/gate-e-w5-candidates/candidate_manifest.json`

## New UI Lab candidate code (`src/app/dev/ui-lab/gate-e/e05-team-detail/`)

- `page.tsx` — E05 hub index.
- `focus/page.tsx`, `movement/page.tsx`, `history/page.tsx` — the three real candidate routes.
- `shared/e05-fixture-types.ts` — fixture TypeScript contracts.
- `shared/e05-fixture-data.ts` — the one shared fixture family.
- `shared/e05-pattern-fixture.ts` — real `TeamSeasonPattern` records + `presentPattern()`.
- `shared/e05-movement-direction.ts` — `deriveMovementDirection()`/`movementDirectionRoleLabel()`.
- `shared/e05-identity-header.tsx` — stable team/group/season identity + tab rail.
- `shared/e05-season-patterns-row.tsx` — collapsed Season Patterns presentation.
- `shared/e05-focus-panel.tsx` — fixture-local Team Focus lifecycle UI.
- `shared/e05-movement-list.tsx` — recorded movement list.
- `shared/e05-history-list.tsx` — finalized-round history list.
- `shared/e05-page-shell.tsx` — UI-Lab-only chrome.
- `__tests__/e05-fixture-integrity.test.ts` — fixture reconciliation + ranking-pipeline parity.
- `__tests__/e05-movement-direction.test.ts` — direction/label unit tests.
- `__tests__/e05-focus-panel.test.tsx` — Focus interaction tests (jsdom).
- `__tests__/pages.test.tsx` — shared identity + per-task page tests (jsdom).

## Modified (narrow, additive only)

- `e2e/ui-lab-gate-e.spec.ts` — appended the E05 Playwright suite (25 tests after remediation
  round 2's additions). No existing test changed.
- `scripts/ui-lab-visual-review.mjs` — appended three scenario entries
  (`gate-e-w5-e05-focus`/`-movement`/`-history`). No existing scenario entry changed.

## Remediation round 2 (E05-R1 through R4)

New:

- `shared/e05-core-selection.ts` — `computeCoreCount()` (E05-R3).
- `__tests__/e05-core-selection.test.ts` — its unit tests.

Modified:

- `shared/e05-pattern-fixture.ts` — rebuilt via the real `buildTacticalThemePatterns()` with
  real observation evidence, instead of hand-authored classification (E05-R1).
- `shared/e05-focus-panel.tsx` — active-focus cap enforced on reopen; deterministic fixture-local
  clock (E05-R2).
- `shared/e05-fixture-data.ts` — added `roundCoreSelections`; `coreCount` now derived, not a
  literal (E05-R3).
- `shared/e05-fixture-types.ts` — added `E05RoundCoreSelection` type.
- `shared/e05-season-patterns-row.tsx` — each chip is now its own evidence disclosure (E05-R4).
- `focus/page.tsx` — passes the fixture's `referenceTime` to `E05FocusPanel`.
- `__tests__/e05-fixture-integrity.test.ts`, `__tests__/e05-focus-panel.test.tsx`,
  `__tests__/pages.test.tsx` — expanded regression coverage for all four fixes.
- `e2e/ui-lab-gate-e.spec.ts` — added reopen-cap and Season-Patterns-disclosure Playwright tests.
- `docs/ui-lab/gate-e-w5-candidates/DATA_TRUTH_AND_FIXTURES.md`, `BLOCKERS.md`,
  `SCENARIO_REGISTER.md`, `ADMIN_CAPABILITY_PRESERVATION.md`, `INTERACTION_AND_STATE_AUDIT.md`,
  `VISUAL_VS_CURRENT.md`, `REVIEW_RECORD.md`, `candidate_manifest.json` — updated to describe the
  remediated behaviour.

## Not touched

No file under `src/components/team/**`, `src/components/teams/**`, `src/lib/team-season-profile/
**` (read-only — `qualitative-patterns.ts`/`trajectory.ts`/`contracts.ts`/`presentation.ts` are
read and called, never modified), `src/lib/coaching/team-focus.ts` (read-only), any Server Action
file, any Prisma schema/migration, `features/matchboard.feature`, `AGENTS.md`, or any other UI
Lab gate's directory.

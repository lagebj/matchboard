# Gate E W3 — Changed Files

## Remediation (2026-11-30)

Following the independent external review documented in `REVIEW_RECORD.md` "Remediation
review", on top of the original implementation listed below:

### Modified

- `e2e/ui-lab-gate-e.spec.ts` — fixed a Playwright locator strict-mode violation
  (`getByText("Less evident recently")` matched two elements), and rewrote the E07 window-
  breakdown assertions and added an E03 percentage-point assertion to match the corrected
  rendering described below.
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/shared/seasonal-themes-fixtures.ts` — rewritten:
  patterns are now produced by the real `buildTacticalThemePatterns()` from a fixed 10-match
  observation fixture, never hand-assigned. Exports `SeasonWindowBounds`/`TWO_WINDOWS_BOUNDS` and
  the underlying match/observation fixture data.
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/shared/seasonal-window-breakdown.tsx` — now takes
  a `windowBounds: SeasonWindowBounds` prop and renders real match dates / eligible-match totals
  per window instead of deriving a boundary from `firstObservedAt`/`lastObservedAt`.
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/two-windows/page.tsx` — passes `windowBounds`
  through to `SeasonalWindowBreakdown`.
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/shared/__tests__/seasonal-themes-fixtures.test.ts`
  — rewritten to independently re-derive trajectory/confidence from the raw observation fixture
  via the real classifier functions, rather than asserting a hand-assigned label echoes back.
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/two-windows/__tests__/page.test.tsx` — rewritten
  to assert the real date ranges/eligible counts and to avoid ambiguous `getByText` substring
  matching (scoped `container.querySelectorAll`/`textContent` checks instead).
- `src/app/dev/ui-lab/gate-e/e03-season-review/shared/season-review-comparator-panel.tsx` —
  rewritten: reads raw `OpportunityDistributionInput` facts directly (not the selector's
  eligibility-gated story output) and compares denominator-normalised shares via
  `compareOpportunityShares()`, in percentage points, with a genuine zero treated as a valid
  baseline.
- `src/app/dev/ui-lab/gate-e/e03-season-review/rich/page.tsx`,
  `src/app/dev/ui-lab/gate-e/e03-season-review/sparse/page.tsx` — updated to pass the new
  `SeasonReviewComparatorPanel` props (raw facts, not stories); removed the now-unused
  `previousModel` variable.
- `src/app/dev/ui-lab/gate-e/e03-season-review/rich/__tests__/page.test.tsx` — added an assertion
  for the share-based, denominator-visible, percentage-point comparator output.
- `src/app/dev/ui-lab/gate-e/e03-season-review/shared/season-review-fixtures.ts` — corrected a
  stale doc comment claiming the sparse fixture produces one eligible story (it produces two; the
  fixture data itself did not change).

### New

- `src/app/dev/ui-lab/gate-e/e03-season-review/shared/opportunity-share-comparison.ts` — pure
  `compareOpportunityShares()` function (UI-Lab-only).
- `src/app/dev/ui-lab/gate-e/e03-season-review/shared/__tests__/opportunity-share-comparison.test.ts`
  — table-driven tests covering the raw-count example, both zero-baseline directions, a missing
  previous season, zero-denominator seasons on either side, and an identical-season comparison.

No production file (`src/app/(app)/**`, `src/components/**`, `src/domain/**`, `src/lib/season/**`,
`src/lib/team-season-profile/**`, `src/lib/evidence/**`) was touched by the remediation — every
change is under `src/app/dev/ui-lab/gate-e/**`, its tests, or `e2e/ui-lab-gate-e.spec.ts`.

## Original implementation

### Modified

- `src/app/dev/ui-lab/gate-e/page.tsx` — added E03/E07 entries to the Gate E index.
- `e2e/ui-lab-gate-e.spec.ts` — appended E03/E07 Playwright suites (`describe` blocks only; every
  existing E01/E02 test is unchanged).
- `scripts/ui-lab-visual-review.mjs` — registered 4 new on-demand capture scenario slugs
  (`gate-e-w3-e03-sparse`, `gate-e-w3-e03-rich`, `gate-e-w3-e07-two-windows`,
  `gate-e-w3-e07-insufficient`); no existing scenario entry changed.

## New — E03 (Season Review story evidence)

- `src/app/dev/ui-lab/gate-e/e03-season-review/page.tsx` — index.
- `src/app/dev/ui-lab/gate-e/e03-season-review/sparse/page.tsx`
- `src/app/dev/ui-lab/gate-e/e03-season-review/sparse/__tests__/page.test.tsx`
- `src/app/dev/ui-lab/gate-e/e03-season-review/rich/page.tsx`
- `src/app/dev/ui-lab/gate-e/e03-season-review/rich/__tests__/page.test.tsx`
- `src/app/dev/ui-lab/gate-e/e03-season-review/shared/season-review-fixtures.ts`
- `src/app/dev/ui-lab/gate-e/e03-season-review/shared/__tests__/season-review-fixtures.test.ts`
- `src/app/dev/ui-lab/gate-e/e03-season-review/shared/season-review-comparator-panel.tsx`
  (directional, UI-Lab-only)

## New — E07 (seasonal team themes)

- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/page.tsx` — index.
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/two-windows/page.tsx`
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/two-windows/__tests__/page.test.tsx`
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/insufficient/page.tsx`
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/insufficient/__tests__/page.test.tsx`
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/shared/seasonal-themes-fixtures.ts`
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/shared/__tests__/seasonal-themes-fixtures.test.ts`
- `src/app/dev/ui-lab/gate-e/e07-seasonal-themes/shared/seasonal-window-breakdown.tsx`
  (directional, UI-Lab-only)

## New — documentation

- `docs/ui-lab/gate-e-w3-candidates/SOURCE_RECONCILIATION.md`
- `docs/ui-lab/gate-e-w3-candidates/CURRENT_STATE_AUDIT.md`
- `docs/ui-lab/gate-e-w3-candidates/WAVE_SCOPE.md`
- `docs/ui-lab/gate-e-w3-candidates/SCENARIO_REGISTER.md`
- `docs/ui-lab/gate-e-w3-candidates/DATA_TRUTH_AND_FIXTURES.md`
- `docs/ui-lab/gate-e-w3-candidates/EVIDENCE_PROVENANCE.md`
- `docs/ui-lab/gate-e-w3-candidates/INTERACTION_AND_STATE_AUDIT.md`
- `docs/ui-lab/gate-e-w3-candidates/VISUAL_VS_CURRENT.md`
- `docs/ui-lab/gate-e-w3-candidates/BLOCKERS.md`
- `docs/ui-lab/gate-e-w3-candidates/CHANGED_FILES.md` (this file)
- `docs/ui-lab/gate-e-w3-candidates/REVIEW_RECORD.md`
- `docs/ui-lab/gate-e-w3-candidates/candidate_manifest.json`

## Not touched

No file under `src/app/(app)/**`, `src/components/**` (outside this list), `src/domain/**`,
`src/lib/season/**`, `src/lib/team-season-profile/**`, `src/lib/evidence/**`, `prisma/**`, or any
auth/permission/deployment configuration. No production route, component, or domain service was
modified.

## External

- GitHub issue [#856](https://github.com/lagebj/matchboard/issues/856) filed for an unrelated,
  pre-existing flaky test observed during validation (`BLOCKERS.md` BLK-E07-03) — not a repository
  file change.

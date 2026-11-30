# Gate E W3 — Changed Files

## Modified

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

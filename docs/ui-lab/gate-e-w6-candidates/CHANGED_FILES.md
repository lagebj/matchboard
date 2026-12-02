# Gate E W6 (E06) — changed files

## Added

```
src/app/dev/ui-lab/gate-e/e06-administration/shared/e06-fixture-types.ts
src/app/dev/ui-lab/gate-e/e06-administration/shared/e06-fixture-data.ts
src/app/dev/ui-lab/gate-e/e06-administration/shared/e06-page-shell.tsx
src/app/dev/ui-lab/gate-e/e06-administration/shared/e06-role-toggle.tsx
src/app/dev/ui-lab/gate-e/e06-administration/settings/page.tsx
src/app/dev/ui-lab/gate-e/e06-administration/settings/e06-settings-view.tsx
src/app/dev/ui-lab/gate-e/e06-administration/rules-valid/page.tsx
src/app/dev/ui-lab/gate-e/e06-administration/rules-valid/e06-rules-valid-view.tsx
src/app/dev/ui-lab/gate-e/e06-administration/rules-edge/page.tsx
src/app/dev/ui-lab/gate-e/e06-administration/rules-edge/e06-rules-edge-view.tsx
src/app/dev/ui-lab/gate-e/e06-administration/group-access/page.tsx
src/app/dev/ui-lab/gate-e/e06-administration/group-access/e06-group-access-view.tsx
src/app/dev/ui-lab/gate-e/e06-administration/page.tsx
src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-fixture-data.test.ts
src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-settings-view.test.tsx
src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-rules-valid-view.test.tsx
src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-rules-edge-view.test.tsx
src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-group-access-view.test.tsx
docs/ui-lab/gate-e-w6-candidates/SOURCE_RECONCILIATION.md
docs/ui-lab/gate-e-w6-candidates/CURRENT_STATE_AUDIT.md
docs/ui-lab/gate-e-w6-candidates/WAVE_SCOPE.md
docs/ui-lab/gate-e-w6-candidates/SCENARIO_REGISTER.md
docs/ui-lab/gate-e-w6-candidates/DATA_TRUTH_AND_FIXTURES.md
docs/ui-lab/gate-e-w6-candidates/PERMISSION_AND_ACTION_CONTRACT.md
docs/ui-lab/gate-e-w6-candidates/FORM_VALIDATION_MATRIX.md
docs/ui-lab/gate-e-w6-candidates/ADMIN_CAPABILITY_PRESERVATION.md
docs/ui-lab/gate-e-w6-candidates/INTERACTION_AND_STATE_AUDIT.md
docs/ui-lab/gate-e-w6-candidates/VISUAL_VS_CURRENT.md
docs/ui-lab/gate-e-w6-candidates/BLOCKERS.md
docs/ui-lab/gate-e-w6-candidates/CHANGED_FILES.md
docs/ui-lab/gate-e-w6-candidates/REVIEW_RECORD.md
docs/ui-lab/gate-e-w6-candidates/candidate_manifest.json
```

## Modified

```
src/app/dev/ui-lab/gate-e/page.tsx          — added E05/E06 links, removed stale deferred language
e2e/ui-lab-gate-e.spec.ts                   — Gate E index discoverability regression + E06 suites
scripts/ui-lab-visual-review.mjs            — registered the four E06 scenarios for on-demand capture
package.json / package-lock.json / src/lib/version/index.ts — version bump (see REVIEW_RECORD.md)
```

## PR #866 remediation (E06-R1–R4) — added and modified

```
Added:
  src/app/dev/ui-lab/gate-e/e06-administration/shared/e06-numeric-input.ts
  src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-numeric-input.test.ts

Modified:
  src/app/dev/ui-lab/gate-e/e06-administration/rules-valid/e06-rules-valid-view.tsx
  src/app/dev/ui-lab/gate-e/e06-administration/rules-edge/e06-rules-edge-view.tsx
  src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-rules-valid-view.test.tsx
  src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-rules-edge-view.test.tsx
  src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-fixture-data.test.ts
  e2e/ui-lab-gate-e.spec.ts                   — 7 new E06-R1/R2/R3/R4 regression tests
  docs/ui-lab/gate-e-w6-candidates/FORM_VALIDATION_MATRIX.md
  docs/ui-lab/gate-e-w6-candidates/INTERACTION_AND_STATE_AUDIT.md
  docs/ui-lab/gate-e-w6-candidates/BLOCKERS.md
  docs/ui-lab/gate-e-w6-candidates/CHANGED_FILES.md
  docs/ui-lab/gate-e-w6-candidates/REVIEW_RECORD.md
  docs/ui-lab/gate-e-w6-candidates/candidate_manifest.json
```

Not touched by the remediation: `shared/e06-fixture-types.ts`, `shared/e06-fixture-data.ts`,
`shared/e06-page-shell.tsx`, `shared/e06-role-toggle.tsx`, the `settings/` and `group-access/`
views and their tests, `scripts/ui-lab-visual-review.mjs` — none of E06-R1–R4 concerned those
files.

## PR #866 remediation (E06-R5) — modified

```
src/app/dev/ui-lab/gate-e/e06-administration/rules-valid/e06-rules-valid-view.tsx
src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-rules-valid-view.test.tsx
e2e/ui-lab-gate-e.spec.ts                   — 2 new E06-R5 regression tests
docs/ui-lab/gate-e-w6-candidates/FORM_VALIDATION_MATRIX.md
docs/ui-lab/gate-e-w6-candidates/INTERACTION_AND_STATE_AUDIT.md
docs/ui-lab/gate-e-w6-candidates/CHANGED_FILES.md
docs/ui-lab/gate-e-w6-candidates/REVIEW_RECORD.md
```

Not touched by this remediation: `shared/e06-numeric-input.ts` (the parser itself needed no
change — the bug was purely in the view's own dirty-state comparison), RULES-EDGE (its scenarios
are Validate-only; they never commit a saved value, so there is no analogous "saved but still
shows dirty" state to fix), SETTINGS, GROUP-ACCESS.

## Not modified (verified)

No file under `src/app/(app)/`, `src/lib/rules/`, `src/lib/groups/`, `src/lib/auth/`, or
`prisma/` was changed. No existing Gate E W1–W5 candidate file was changed.

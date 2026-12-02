# Gate E W7 (E08) — Changed files

## New — candidate implementation

```
src/app/dev/ui-lab/gate-e/e08-squad-proposal/page.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/valid/page.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/valid/e08-valid-view.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/invalid/page.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/invalid/e08-invalid-view.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/existing/page.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/existing/e08-existing-view.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/provider-failure/page.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/provider-failure/e08-provider-failure-view.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-types.ts
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-data.ts
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-validation.ts
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-page-shell.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-pitch-view.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-proposal-panel.tsx
```

## New — tests

```
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-validation.test.ts
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-valid-view.test.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-invalid-view.test.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-existing-view.test.tsx
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-provider-failure-view.test.tsx
```

## New — documentation

```
docs/ui-lab/gate-e-w7-candidates/SOURCE_RECONCILIATION.md
docs/ui-lab/gate-e-w7-candidates/CURRENT_STATE_AUDIT.md
docs/ui-lab/gate-e-w7-candidates/WAVE_SCOPE.md
docs/ui-lab/gate-e-w7-candidates/SCENARIO_REGISTER.md
docs/ui-lab/gate-e-w7-candidates/DATA_TRUTH_AND_FIXTURES.md
docs/ui-lab/gate-e-w7-candidates/PROPOSAL_AND_VALIDATION_CONTRACT.md
docs/ui-lab/gate-e-w7-candidates/ELIGIBILITY_AUTHORITY_MATRIX.md
docs/ui-lab/gate-e-w7-candidates/EXACT_SLOT_VALIDATION_MATRIX.md
docs/ui-lab/gate-e-w7-candidates/EXISTING_ASSIGNMENT_PRESERVATION.md
docs/ui-lab/gate-e-w7-candidates/PROVIDER_FAILURE_AND_STALENESS.md
docs/ui-lab/gate-e-w7-candidates/INTERACTION_AND_STATE_AUDIT.md
docs/ui-lab/gate-e-w7-candidates/VISUAL_VS_CURRENT.md
docs/ui-lab/gate-e-w7-candidates/BLOCKERS.md
docs/ui-lab/gate-e-w7-candidates/CHANGED_FILES.md
docs/ui-lab/gate-e-w7-candidates/REVIEW_RECORD.md
docs/ui-lab/gate-e-w7-candidates/candidate_manifest.json
```

## Modified

```
src/app/dev/ui-lab/gate-e/page.tsx          — add the E08 link; correct the "E08 remains deferred" copy
e2e/ui-lab-gate-e.spec.ts                   — add E08 index/candidate coverage; EXPECTED_WAVES now includes "E08"; remove the now-false "E08 is not listed" test
```

## Modified — independent-review remediation (see REVIEW_RECORD.md)

```
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-validation.ts     — fix: unprotected existing assignees now re-run the same match-eligibility gate as proposed intentions (new EXISTING_ASSIGNMENT_NO_LONGER_ELIGIBLE code); fix: requiredSlots type predicate now asserts CanonicalTacticalPosition (was a pre-existing, never-locally-surfaced typecheck error); removed the dead disagreesWithProposal field; renamed proposedPlayerByRole → explicitlyProposedPlayerRefs
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-types.ts  — removed disagreesWithProposal; corrected proposedPlayerRef's doc comment
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-validation.test.ts — added regression test for the BLOCKING fix; added the three missing "mandatory football example" tests (P05 side modifier, P09 vs P10 emergency winger, P13 guest/unresolved); added the INCOMPLETE_ALTERNATIVE / "eligible player benched by simultaneous coverage" test
docs/ui-lab/gate-e-w7-candidates/REVIEW_RECORD.md    — new; the real review record (did not previously exist despite being referenced)
docs/ui-lab/gate-e-w7-candidates/BLOCKERS.md         — corrected the premature "no blocking findings"/"typecheck clean" claims
docs/ui-lab/gate-e-w7-candidates/candidate_manifest.json — corrected the top-level note to reflect both review passes and their fixes
```

## Not touched

No production Event, League, selection, AI, or position-domain source file was modified. No
Server Action, API route, Prisma schema, migration, or policy file changed. No existing Gate E
E01–E07 candidate file changed beyond the shared index page above.

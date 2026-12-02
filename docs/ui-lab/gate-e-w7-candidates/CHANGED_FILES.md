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

## Modified — PR #867 remediation round (E08-R1 through E08-R6; see REVIEW_RECORD.md "Round 3")

```
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-validation.ts     — E08-R1: new validateProtectedAssignment() + matchEligibilityFor() reused for protected assignments; E08-R2: every L1 structural rejection now also pushes a blocking issue; new requestedAction/role-vocabulary/alternative-reference checks; E08-R3: duplicate/invalid/FREE formation slots classified explicitly before matching; E08-R4: eventEligibility() rewritten as a positive allowlist; E08-R5: computeFixtureFingerprint() now covers eventMembership/kind/targetTeamRef/positionalOverrideConfirmed, bumped to v2:
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-types.ts  — new positionalOverrideConfirmed on FixtureExistingAssignment; new ProtectedAssignmentStatus type + protectedAssignmentStatus on SlotValidationResult; new invalidFormationSlotIds/freeFormationSlotIds on ProposalValidationOutcome
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-data.ts   — E08-R6: rawRecordsForHash now includes full valid/invalid/existing-squad match+proposal source content (proposal content minus its own derived inputFingerprint), not just the ten invalid-scenario ids
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-proposal-panel.tsx — protected-slot tone/explanation now distinguishes VALID/MANUAL_OVERRIDE_AUTHORISED/INVALID/UNVERIFIABLE instead of collapsing every non-automatically-eligible protected slot into the same "danger" presentation
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-validation.test.ts — 53 new tests: nine E08-R1, nine E08-R2, seven E08-R3, seven E08-R4, fourteen E08-R5, one central-invariant test, plus two existing tests strengthened (ten-code set, protected-assignment status)
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-fixture-data.test.ts — rewritten to construct an independent copy of the hash input (never reusing rawRecordsForHash) and verify six distinct material changes each flip fixtureSha256
e2e/ui-lab-gate-e.spec.ts — one new E08-EXISTING test demonstrating a previously-valid result replaced by an invalid one when switching to the rejected alternative (section 12's required browser-level transition proof)
docs/ui-lab/gate-e-w7-candidates/REVIEW_RECORD.md               — appended "Round 3" section (previous rounds preserved verbatim)
docs/ui-lab/gate-e-w7-candidates/BLOCKERS.md                    — review-round count updated
docs/ui-lab/gate-e-w7-candidates/ELIGIBILITY_AUTHORITY_MATRIX.md — documented the E08-R1/R4 fixes
docs/ui-lab/gate-e-w7-candidates/EXACT_SLOT_VALIDATION_MATRIX.md — documented the E08-R3 fix
docs/ui-lab/gate-e-w7-candidates/EXISTING_ASSIGNMENT_PRESERVATION.md — corrected the "purely for display" claim; documented E08-R1
docs/ui-lab/gate-e-w7-candidates/PROPOSAL_AND_VALIDATION_CONTRACT.md — L1–L4 pipeline description rewritten for E08-R1/R2/R3/R4
docs/ui-lab/gate-e-w7-candidates/DATA_TRUTH_AND_FIXTURES.md      — documented the E08-R5/R6 fixes
docs/ui-lab/gate-e-w7-candidates/INTERACTION_AND_STATE_AUDIT.md  — corrected the stale "27 Vitest node tests" count to 92
docs/ui-lab/gate-e-w7-candidates/candidate_manifest.json         — fixtureSha256 updated (new value, all four candidates); note describes Round 3
```

## Modified — PR #867 remediation round (E08-R7 through E08-R10; see REVIEW_RECORD.md "Round 4")

```
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-validation.ts     — new groupBy() helper; new assignment-graph validation stage (knownSlotIds/assignmentsBySlotId/assignmentsByPlayerRef) run before L1: E08-R8 duplicate-slot-ownership + unknown-slot checks; E08-R9 unknown-unprotected-player check; E08-R7 cross-category duplicate-player check; E08-R10 full ALTERNATIVE_TO target resolution (self-replacement/unknown/not-assigned/ambiguous); poolRefs and openRequiredSlots updated to exclude every newly-detected invalid reference/slot
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-validation.test.ts — 25 new tests: four E08-R7, five E08-R8, four E08-R9, eight E08-R10, four cross-cutting "assignment-graph invariants" tests, plus a new emptyProposal() test helper
docs/ui-lab/gate-e-w7-candidates/REVIEW_RECORD.md               — appended "Round 4" section (previous rounds preserved verbatim)
docs/ui-lab/gate-e-w7-candidates/BLOCKERS.md                    — review-round count updated to four
docs/ui-lab/gate-e-w7-candidates/EXISTING_ASSIGNMENT_PRESERVATION.md — documented the complete-graph fix (Round 4)
docs/ui-lab/gate-e-w7-candidates/PROPOSAL_AND_VALIDATION_CONTRACT.md — pipeline description extended with the assignment-graph integrity stage and the rewritten ALTERNATIVE_TO resolution
docs/ui-lab/gate-e-w7-candidates/INTERACTION_AND_STATE_AUDIT.md  — test count corrected to 117; added the no-throw verification note
docs/ui-lab/gate-e-w7-candidates/CHANGED_FILES.md               — this section
```

No fixture source data changed in Round 4 (`e08-fixture-data.ts` untouched) — `fixtureSha256` is
unchanged from Round 3 and `candidate_manifest.json`'s hash fields were not re-edited this round.

## Modified — PR #867 remediation round (E08-R11 and E08-R12; see REVIEW_RECORD.md "Round 5")

```
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-validation.ts     — E08-R11: validateProtectedAssignment()'s targetRole parameter is now CanonicalTacticalPosition | null; new FREE-slot protected-assignment validation stage producing freeSlotProtectedAssignments; E08-R12: new ALTERNATIVE_TO fulfillment check run once slotResults is built, comparing the target slot's real resolvedPlayerRef against the proposer, producing ALTERNATIVE_TARGET_NOT_REPLACED with a specific reason
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-types.ts  — new freeSlotProtectedAssignments: SlotValidationResult[] field on ProposalValidationOutcome
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-proposal-panel.tsx — new E08FreeSlotAssignments component (reuses PROTECTED_STATUS_TONE/PROTECTED_STATUS_EXPLANATION); E08ProposedChanges now shows "Requested replacement of X" plus fulfilled/unfulfilled status with the specific reason for ALTERNATIVE_TO intentions
src/app/dev/ui-lab/gate-e/e08-squad-proposal/valid/e08-valid-view.tsx     — renders E08FreeSlotAssignments
src/app/dev/ui-lab/gate-e/e08-squad-proposal/invalid/e08-invalid-view.tsx — renders E08FreeSlotAssignments
src/app/dev/ui-lab/gate-e/e08-squad-proposal/existing/e08-existing-view.tsx — renders E08FreeSlotAssignments
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-validation.test.ts — 17 new tests: eight E08-R11 (R11.1–R11.8), nine E08-R12 (R12.1–R12.10, two combined)
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-proposal-panel.test.tsx — new file, 5 component tests proving E08FreeSlotAssignments and the ALTERNATIVE_TO fulfilled/unfulfilled UI render correctly against real computed outcomes
docs/ui-lab/gate-e-w7-candidates/REVIEW_RECORD.md               — appended "Round 5" section, including the brief's required fresh independent final review (previous rounds preserved verbatim)
docs/ui-lab/gate-e-w7-candidates/BLOCKERS.md                    — review-round count updated to five; three new disclosed, non-blocking observations from the fresh final review
docs/ui-lab/gate-e-w7-candidates/PROPOSAL_AND_VALIDATION_CONTRACT.md — pipeline description extended with the FREE-slot protected-assignment stage and the ALTERNATIVE_TO fulfillment check
docs/ui-lab/gate-e-w7-candidates/EXISTING_ASSIGNMENT_PRESERVATION.md — documented the FREE-slot fix (Round 5)
docs/ui-lab/gate-e-w7-candidates/CHANGED_FILES.md               — this section
```

No fixture source data changed in Round 5 (`e08-fixture-data.ts` untouched) — `fixtureSha256` is
unchanged from Round 3/4 and `candidate_manifest.json`'s hash fields were not re-edited this round.

## Modified — PR #867 remediation round (E08-R13 and E08-R14; see REVIEW_RECORD.md "Round 6")

```
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-validation.ts     — E08-R13: removed the match.slots.length > 0 condition from NO_EXACT_FORMATION_CONTEXT; requiredSlots.length === 0 is now the sole, unconditional trigger
src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-proposal-panel.tsx — E08-R14: new FREE_SLOT_STATUS_EXPLANATION map (presentation-only); E08FreeSlotAssignments now reads it instead of the shared exact-slot PROTECTED_STATUS_EXPLANATION map for MANUAL_OVERRIDE_AUTHORISED
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-validation.test.ts — 6 new tests: E08-R13 describe block (R13.1–R13.6)
src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-proposal-panel.test.tsx — updated the existing "valid FREE-slot" test to assert the new wording and the absence of the old one; added a new describe block proving exact-slot DEVELOPMENTAL-tier manual overrides keep their original ADR-0129 wording
docs/ui-lab/gate-e-w7-candidates/REVIEW_RECORD.md               — appended "Round 6" section, including the brief's required fresh independent final review (previous rounds preserved verbatim)
docs/ui-lab/gate-e-w7-candidates/BLOCKERS.md                    — review-round count updated to six
docs/ui-lab/gate-e-w7-candidates/PROPOSAL_AND_VALIDATION_CONTRACT.md — documented the E08-R13 condition fix and the E08-R14 presentation-only wording split
docs/ui-lab/gate-e-w7-candidates/CHANGED_FILES.md               — this section
```

No fixture source data changed in Round 6 (`e08-fixture-data.ts` untouched) — `fixtureSha256` is
unchanged from Round 3/4/5 and `candidate_manifest.json`'s hash fields were not re-edited this
round.

## Not touched

No production Event, League, selection, AI, or position-domain source file was modified. No
Server Action, API route, Prisma schema, migration, or policy file changed. No existing Gate E
E01–E07 candidate file changed beyond the shared index page above.

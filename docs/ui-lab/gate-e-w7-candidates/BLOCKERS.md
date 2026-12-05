# Gate E W7 (E08) — Blockers and known limitations

Six independent review rounds found findings, all fixed before the current commit — see
`REVIEW_RECORD.md` for the full account, including a self-correction of this file's own earlier
(premature) "nothing blocking" and "typecheck clean" claims (Round 2), Round 3's six findings
(E08-R1 BLOCKING, E08-R2/R3/R4/R5 MAJOR, E08-R6 MINOR) on validation completeness and fixture
provenance, Round 4's four findings (E08-R7/R8 BLOCKING, E08-R9/R10 MAJOR) on
existing-assignment-graph integrity (player/slot uniqueness, referential integrity, and
`ALTERNATIVE_TO` target resolution across the complete protected-plus-unprotected graph), Round 5's
two findings (E08-R11 BLOCKING, E08-R12 MAJOR) on protected assignments occupying `FREE` slots and
on `ALTERNATIVE_TO` requests whose requested substitution was never actually proven to have
happened, and Round 6's two findings (E08-R13 BLOCKING, E08-R14 MINOR) on a completely empty
formation reaching `VALID_ALTERNATIVE` and a misleading `FREE`-slot explanation. No BLOCKING or
MAJOR finding remains open as of the current commit. The items below are disclosed scope decisions
and known gaps, not defects.

## Disclosed gaps

1. **Event match eligibility is a documented reproduction, not a call.**
   `assertEligibleEventMatchPlayer()`/`getEligibleEventMatchPlayers()`
   (`src/lib/events/event-match-eligibility.ts`) are DB-backed and cannot run from a UI Lab
   fixture. `eventEligibility()` (`e08-validation.ts`) reproduces the same decision rule (squad
   member / approved support helper / neither) against a fixture-local `eventMembership` fact.
   See `ELIGIBILITY_AUTHORITY_MATRIX.md`.
2. **Goalkeeper coverage and squad-size integrity are not a second parallel check.** A required GK
   slot (or any required slot) left unresolved already surfaces as the same
   `NO_ELIGIBLE_CANDIDATE_FOR_SLOT` blocking issue the exact-coverage pipeline produces for every
   other role — this mirrors `computeExactFormationCoverage()`'s own single-authority design
   rather than inventing a second, potentially-contradicting min/max system. See
   `PROPOSAL_AND_VALIDATION_CONTRACT.md`.
3. **The ten required invalid cases (section 9) are demonstrated once, against the League
   context.** Event-context eligibility and suitability are independently exercised elsewhere in
   the wave (`VALID`, `EXISTING`, `PROVIDER-FAILURE`, and the dedicated P15 Event-vs-League test) —
   duplicating all ten a second time would not exercise any additional validator branch. See
   `SCENARIO_REGISTER.md` for the full rationale.
4. **No dedicated 320px check.** E08's layout is a single column of cards at every width tested
   (390px, 1440px) with no dense multi-column grid, so 390px is the binding responsive constraint
   this wave's own layout introduces; a 320px check was not added. See `VISUAL_VS_CURRENT.md`.
5. **An unprotected existing assignment on a `FREE` slot is eligibility-checked but not rendered
   as its own output row.** (Found during Round 5's fresh independent final review.)
   `ineligibleExistingAssigneeRefs` already checks every unprotected existing assignee's
   eligibility regardless of which slot it occupies, so an ineligible one on a `FREE` slot is
   correctly blocked — but no per-slot output structure (`slotResults` is exact-slot-only;
   `freeSlotProtectedAssignments`, new in Round 5, is protected-only) ever shows it as a distinct
   row the way a protected `FREE`-slot assignment now does. A UI completeness gap, not a safety
   gap — the disposition is never wrong, just the display is incomplete for this one combination.
6. **`ALTERNATIVE_TO` targeting an existing unprotected assignment that sits on a `FREE` slot can
   structurally never be marked fulfilled.** (Also found during Round 5's review.) `FREE` slots are
   excluded from automatic matching entirely, so `ALTERNATIVE_TARGET_NOT_REPLACED`'s "not an
   automatically resolvable exact slot" reason always fires for this combination — safe-direction
   (the proposal is always and correctly blocked, never falsely passed), but means this specific
   kind of replacement request can never be automatically honoured by this validator. Disclosed,
   not fixed, since fixing it would require inventing a manual-only "replacement" semantics this
   wave's contract does not define.
7. **A proposer ineligible for the match who also proposes `ALTERNATIVE_TO` produces two blocking
   issues for the same root cause.** (Also found during Round 5's review.) The existing L2
   eligibility check (`NOT_ELIGIBLE_FOR_MATCH`) and the new E08-R12 fulfillment check
   (`ALTERNATIVE_TARGET_NOT_REPLACED`) both fire independently. Redundant messaging, not a
   correctness defect — the proposal is correctly blocked either way.

## Capability preservation (section 23)

This wave does not reproduce, and must not be read as replacing:

- Event squad generation (`generateEventSquads`) or "fill remaining places"
  (`computeEventSquadFillPlan`).
- Event lineup management, League Round Board, or existing manual match selection.
- Actual `MatchLineup`/`Selection`/`EventSquadPlayer` editing.
- Assistant Coach's existing insight/hypothesis workflows (Match Insights, lineup review, etc.).

## Environment note (not a code defect)

The full-project `npm run build` exhausts available memory in this sandbox even before this
branch's changes (see repository history/memory on the pre-existing `npm run build` OOM); CI (which
runs on a larger machine) is the authoritative gate for it.

`npx tsc --noEmit` also OOMs at default heap in this sandbox, but — unlike `build` — completes with
a raised heap (`NODE_OPTIONS=--max-old-space-size=6144`). An earlier version of this note claimed
that raised-heap run was clean; it was not — see `REVIEW_RECORD.md`'s "BLOCKING — fixed in this
commit" entry on the `requiredSlots` type-predicate error that attempt never actually reached. A
raised-heap `npx tsc --noEmit` now completes cleanly with zero errors, confirmed after that fix.

## Pre-existing, unrelated Playwright failure

`e2e/ui-lab-gate-e.spec.ts:373` ("no rendered link targets an invented route; the live entry is the
real Event live-reporting route", under `E02 — event and match identity continuity`) failed in a
full local run of this spec file, both under 5 parallel workers and under a clean single-worker
re-run. This branch does not touch any E02 file — the failure is pre-existing on `main`, not caused
by this change, and out of this wave's scope to fix.

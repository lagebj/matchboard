# Gate E W7 (E08) — Review record

Two independent review passes ran against this implementation before this PR was opened. Both are
recorded here in full — this document did not exist when `BLOCKERS.md` and `candidate_manifest.json`
were first drafted, and those files briefly asserted a review had already happened and found
nothing blocking before that was actually true. That premature claim is corrected in this commit
alongside the fixes below (see "Self-correction" at the end of this file).

## Pass 1 — fresh-context independent review (subagent, general-purpose)

Scope: every doc in `docs/ui-lab/gate-e-w7-candidates/`, every source file under
`e08-squad-proposal/`, a diff of every canonical import against `main` (confirmed zero diff in
`src/domain/positions/`, `src/lib/selection/`, `src/lib/events/`, `src/lib/ai/contracts.ts`), both
vitest suites (34 node + 17 component tests, at that point all green), a real local dev server plus
the E08 Playwright suite (17/17), and the disclosed pre-existing E02 Playwright failure (reproduced
independently and confirmed unrelated to this branch).

### BLOCKING — fixed in this commit

**An unprotected pre-existing assignment's player bypassed match-eligibility checks entirely.**

`e08-validation.ts`'s candidate pool (`poolRefs`) added every player already holding an
*unprotected* existing assignment unconditionally — with no availability, same-round-conflict, or
League/Event eligibility check. Reproduced directly: patching `buildExistingSquadScenario("LEAGUE")`
so its unprotected `slot-cm` assignee (`P04`) becomes `availableForMatch: false`, without
mentioning `P04` anywhere in the proposal, returned `VALID_ALTERNATIVE` with `slot-cm` resolved to
`P04` and `automaticallyEligible: true`. This directly contradicted XR-P02's own claim ("validates
every exact match slot via canonical eligibility") and was untested — no fixture or test exercised
an unavailable/ineligible player who already held an unprotected assignment.

**Fix applied:** extracted the L2 eligibility check (availability → same-round conflict → League/
Event eligibility) into one shared `matchEligibilityFor()` function, now run identically over (a)
every newly proposed intention and (b) every pre-existing *unprotected* assignee. An assignee who
fails it is excluded from the matching pool and surfaces a new blocking issue code,
`EXISTING_ASSIGNMENT_NO_LONGER_ELIGIBLE`, naming the player, the slot, and the reason. Regression
test added: `e08-validation.test.ts`'s "BLOCKING fix: an unprotected existing assignee who has
since become unavailable is rejected, never silently kept as automatically eligible".

### MAJOR — fixed in this commit

**`REVIEW_RECORD.md` was asserted to exist and to contain a clean verdict, but did not exist.**
`BLOCKERS.md`, `CHANGED_FILES.md`, and `candidate_manifest.json`'s `note` field all referenced this
file and its "no BLOCKING or MAJOR finding" verdict before it had been written — the repository's
own previously-tracked "no premature verification claims" failure mode, recurring a third time.
Fixed by writing this real record and correcting all three documents' claims to match it (see
"Self-correction" below).

### MINOR — fixed in this commit

**`disagreesWithProposal` was permanently dead.** `e08-fixture-types.ts` documented it as
distinguishing "original suggestion vs. resolved outcome" (contract §15); `e08-validation.ts`
hardcoded it `false` at all three construction sites, with no code path ever setting it `true`,
and no UI component reading it. Resolved by removing the field rather than inventing a
slot-specific "disagreement" computation — a proposal only carries unsided, broad role intentions,
never an exact slot id, so computing a true per-slot disagreement would require guessing which
slot a broad role label "meant," which is exactly the kind of invented precision §6 forbids. The
honest, already-working disclosure is the aggregate one: `benchedProposedPlayerRefs` /
`PROPOSED_PLAYER_NOT_ASSIGNED`. The type's doc comment on `proposedPlayerRef` now says this
explicitly.

**`proposedPlayerByRole` was misleadingly named.** It mapped `playerRef → roleIntention` but was
only ever read via `.keys()` (a "was this candidate named anywhere in the proposal" check, not
role-specific). Renamed to `explicitlyProposedPlayerRefs` and changed from a `Map` to a `Set`,
matching actual usage.

## Pass 2 — this review (fresh read of the implementation, before Pass 1's report arrived)

Scope: direct reading of `e08-validation.ts`, `e08-fixture-types.ts`, `e08-fixture-data.ts`,
`e08-proposal-panel.tsx`, all four view components, `e08-validation.test.ts`, and
`e2e/ui-lab-gate-e.spec.ts`'s E08 additions, cross-checked against `src/domain/positions/grid.ts`
(confirmed every fixture formation-slot cell derives the intended canonical position) and the
brief's §16 "mandatory football examples."

### MAJOR — fixed in this commit

**Three of the fixture's own "mandatory football examples" (§16) were built into the roster but
never exercised by any proposal, scenario, or test.** `PARTICIPANTS` in `e08-fixture-data.ts`
declares `P05` (unsided winger, `bestSide: "RIGHT"` — the side-modifier example), `P09` (striker
with a secondary winger declaration — the "stronger emergency winger than a CM" example), and
`P13` (guest player, no declared position — the "unresolved, never invented" example), each with a
comment citing the exact brief requirement it exists to prove. Grep-confirmed: none of the three
appeared in any proposal builder, `INVALID_SCENARIOS` entry, or test file — only in their own
roster-declaration line.

**Fix applied:** added three targeted unit tests to `e08-validation.test.ts` exercising exactly
these cases via the real canonical `classifyExactSuitability()`:
- `P05`'s RW suitability score is strictly greater than its LW score (proving the side modifier
  applies), and an end-to-end `validateSquadProposal()` call resolves the RW slot to `P05`.
- `P09` (ST + secondary RW) is automatically eligible for RW with a strictly higher score than
  `P10` (CM-only), operationalizing the brief's exact comparative claim.
- `P13`'s suitability score is `0` and never automatically eligible for any of six target roles.

A fourth related gap closed in the same pass: the §16 example "an eligible player can remain
unassigned when simultaneous coverage requires another allocation" was also unexercised, as was
the `INCOMPLETE_ALTERNATIVE` disposition (defined in the type and the UI's label/tone maps, never
reached by any fixture or test). One new deterministic test closes both: a redundant,
match-eligible sixth intention (`P10` for the already-filled `CM` slot) added to the valid League
proposal produces zero blocking issues, zero unresolved slots, exactly one benched player, and
`INCOMPLETE_ALTERNATIVE` — regardless of which of the two CM-eligible players the deterministic
matcher actually picks (the test asserts the invariant, not an unpredictable specific winner).

### BLOCKING — fixed in this commit (found only because of this fix's own increased-heap retry)

**`npx tsc --noEmit` had never actually completed against this branch's code — and when it did
complete (via a raised Node heap), it reported seven real, pre-existing type errors**, all
downstream of one root cause: the `requiredSlots` filter's type predicate
(`e08-validation.ts`) asserted `targetRole: SuitabilityTargetRole`, but
`SuitabilityTargetRole = CanonicalTacticalPosition | LegacyTargetAlias` (`compatibility-
projection.ts`) is not a narrowing of `deriveExactTargetRole()`'s actual return type
(`CanonicalTacticalPosition | null`) — `SuitabilityTargetRole` additionally contains the legacy
aliases `"DM"`/`"AM"`/`"ST"`, which are not valid `CanonicalTacticalPosition` values, so TypeScript
correctly rejected the predicate (`TS2677`) and every downstream use of the resulting type
(`TS2322`/`TS2345`) once it got far enough to check them.

Every previous local `npx tsc --noEmit` attempt against this branch — including Pass 1's — had
exhausted the sandbox's available memory before reaching this file, so the error was never
surfaced locally; `BLOCKERS.md`'s original "a second typecheck attempt with a raised heap completed
cleanly with zero errors" claim was false (see "Self-correction" below) at the time it was written.
This would have failed CI's `typecheck` job (which runs on a machine with enough memory to reach
this file) had it reached review in this state.

**Fix applied:** changed the predicate and its one downstream import to `CanonicalTacticalPosition`
(`@/domain/positions/roles`) — the correct, strictly narrower type that genuinely is a subtype of
`SuitabilityTargetRole`, so every call site that accepts the broader type still type-checks.
Verified clean: `NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit` now completes with zero
errors (confirmed twice, including after all other fixes in this record).

## Verification after all fixes in this record

- `NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit` — clean, zero errors.
- `npm run lint` — 0 errors, 3 pre-existing warnings in `src/lib/selection/compute-plan-integrity.ts`
  (unrelated to this branch, not touched by it).
- `npm test` (full project) — 646 node test files / 7034 tests passed; 221 component test files /
  1441 tests passed. (The `ERROR BAD_JSON`/`MISSING_FILE`/`UNEXPECTED_SCENARIO`/etc. lines in the
  output are other suites' own deliberate negative-path fixtures, not failures — confirmed by the
  "646 passed (646)" / "221 passed (221)" summary.)
- `npx vitest run src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-validation.test.ts
  src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-fixture-data.test.ts` — 39/39 passed
  (34 original + 5 added in this record).
- `npx vitest run src/app/dev/ui-lab/gate-e/e08-squad-proposal/ --config
  vitest.config.components.ts` — 17/17 passed, unchanged by these fixes.
- `npm run build` — exhausts available memory in this sandbox both before and after these fixes
  (reproduced on a clean `main` checkout in a prior session; see
  `docs/ui-lab/gate-e-w7-candidates/BLOCKERS.md`'s environment note). CI's `build` job, which runs
  on a machine with sufficient memory, is the authoritative gate.

No BLOCKING or MAJOR finding remains open as of this record.

## Self-correction

This record itself corrects three documents that briefly overstated verification status before this
file existed:

- `BLOCKERS.md` line 3 claimed "No BLOCKING or MAJOR finding remained open after the independent
  review (see `REVIEW_RECORD.md`)" before this file existed, and its environment note claimed a
  raised-heap typecheck "completed cleanly with zero errors" — which was true of the command that
  was actually run, but that attempt had not reached the file containing the real error documented
  above, so the overall claim ("typecheck is clean") was not yet true. Both corrected in this
  commit.
- `candidate_manifest.json`'s top-level `note` claimed "One independent fresh-context review pass
  ran before this manifest was finalised" — true as written, but incomplete: it ran before *this*
  review pass and before the fixes above, so the manifest's implied "ready" state was premature.
  Corrected in this commit to reflect both passes and the fixes.
- `CHANGED_FILES.md` did not yet list the files this record's fixes touched. Corrected in this
  commit.

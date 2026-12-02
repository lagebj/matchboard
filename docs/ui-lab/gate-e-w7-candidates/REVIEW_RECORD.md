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

## Round 3 — PR #867 remediation: E08-R1 through E08-R6

A fresh-context independent source review of commit `93938df3bec7296b03e5d7f896a8f48f71b06e80`
(the reviewed HEAD after Round 2, with technical CI, Security, the production build, and all 159
Gate E browser tests already green) found six further findings. The essential invariant this round
enforces: **a proposal must never receive `VALID_ALTERNATIVE` while any required match condition,
structural requirement, or exact-slot validation remains unverified or invalid.**

### E08-R1 — BLOCKING, fixed: protected assignments bypassed eligibility, suitability, and
assignment-integrity checks entirely

The protected-assignment branch in `validateSquadProposal()` computed a positional classification
for display only — it never let an unavailable/ineligible protected player, a duplicate protected
assignment (one player protected into two exact slots), an unknown protected player reference, or
an `UNSUPPORTED`-tier positional fit with no confirmed override affect `blockingIssues` or
`disposition` at all. Reproduced directly: patching the protected goalkeeper (`P01`) to
`availableForMatch: false` against an otherwise-valid League proposal still returned
`VALID_ALTERNATIVE`.

**Fix:** extracted `validateProtectedAssignment()` — preservation (never automatically reassigned)
and validation (still eligible, non-duplicate, positionally defensible) are now separate concerns.
Every protected assignment is run through the same `matchEligibilityFor()` gate as a newly
proposed player, checked for an unknown participant, checked against every other protected
assignment for the same player, and classified against ADR-0129's manual-override ladder:
`NATURAL`/`STRONG`/`PLAUSIBLE` need nothing extra; `DEVELOPMENTAL` is a legitimate manual placement
with a neutral annotation (no confirmation required); `UNSUPPORTED` requires the fixture's own new
`positionalOverrideConfirmed` evidence on `FixtureExistingAssignment` — never invented — or the
assignment is reported `INVALID` with a `PROTECTED_ASSIGNMENT_UNSUPPORTED_POSITION` blocking issue.
New `ProtectedAssignmentStatus` (`VALID`/`MANUAL_OVERRIDE_AUTHORISED`/`INVALID`/`UNVERIFIABLE`) is
exposed on `SlotValidationResult.protectedAssignmentStatus` and surfaced in
`E08ExactSlotValidation` with a distinct tone and explanation per status, so a legitimate manual
placement no longer renders identically to a genuinely invalid one. New blocking codes:
`UNKNOWN_PROTECTED_PLAYER`, `DUPLICATE_PROTECTED_ASSIGNMENT`, `PROTECTED_ASSIGNMENT_INELIGIBLE`,
`PROTECTED_ASSIGNMENT_UNSUPPORTED_POSITION`. Nine regression tests added
(`e08-validation.test.ts`, "E08-R1" describe block).

### E08-R2 — MAJOR, fixed: a structurally rejected proposal entry could coexist with
`VALID_ALTERNATIVE`

A missing required field or an unknown player reference was recorded in `rejectedIntentions` but
never pushed a `blockingIssues` entry — if the remaining, structurally-sound intentions still
covered every slot, the proposal could still reach `VALID_ALTERNATIVE`. There was also no
validation at all of `requestedAction` (any string was accepted) or of `roleIntention` against the
canonical source-role vocabulary, and an `ALTERNATIVE_TO` intention with no
`alternativeToPlayerRef` was treated as "just an ordinary alternative" rather than rejected.

**Fix:** every structural rejection now also pushes a blocking issue
(`MISSING_REQUIRED_FIELD`, `UNKNOWN_PLAYER_REFERENCE`, `INVALID_REQUESTED_ACTION`,
`UNSUPPORTED_ROLE_INTENTION`, `MISSING_ALTERNATIVE_REFERENCE`), validated via the real
`isSourceRole()` from `@/domain/positions/roles` (never a reinvented taxonomy — `"W"` remains
valid). The existing `MISSING_EVIDENCE` non-blocking warning is unchanged — missing advisory
evidence still never becomes a fabricated domain error. Nine regression tests added (`e08-
validation.test.ts`, "E08-R2" describe block), each starting from an otherwise-complete valid
proposal per the brief's explicit requirement, not merely a proposal already missing players.

### E08-R3 — MAJOR, fixed: an invalid formation slot could disappear from required-slot validation

Any slot whose `roleType`/grid-coordinate combination didn't derive a target role was dropped from
`requiredSlots` with no distinction from a deliberate `FREE` slot, and `NO_EXACT_FORMATION_CONTEXT`
only fired when *every* slot was like that — six valid slots plus one contradictory one produced no
issue at all for the dropped slot and could still reach `VALID_ALTERNATIVE` via the remaining six.

**Fix:** every slot is now classified explicitly — duplicate slot id, deliberate `FREE`
(manual-only, never an error), valid exact slot, or invalid (contradictory roleType/geometry or an
out-of-range coordinate) — before building the matching input. An invalid slot always raises its
own `INVALID_FORMATION_SLOT_GEOMETRY` blocking issue; a duplicate slot id raises
`DUPLICATE_FORMATION_SLOT_ID`. Two new outcome fields, `invalidFormationSlotIds` and
`freeFormationSlotIds`, make the distinction visible to callers/tests without redefining
`coveredSimultaneously`'s existing meaning. Seven regression tests added.

### E08-R4 — MAJOR, fixed: missing Event membership could be treated as eligible (fail-open)

`eventEligibility()` was a negative check (`=== "NONE"` → reject, else allow) against an *optional*
field — a participant with `eventMembership: undefined` (or any unrecognised value) was silently
granted eligibility.

**Fix:** rewritten as a positive allowlist — only `"SQUAD"` or `"HELPER"` ever grants
participation; `undefined`, `null`, `"NONE"`, and any unrecognised value are all rejected
identically. A guest's Event participation (membership) remains distinct from their positional
suitability (still correctly unresolved with no declared position — unaffected by this fix).
Seven regression tests added.

### E08-R5 — MAJOR, fixed: the input fingerprint omitted material eligibility/context facts

`computeFixtureFingerprint()` omitted `eventMembership`, participant `kind`, and `targetTeamRef` —
a material change to any of these would not make an existing proposal `STALE`.

**Fix:** all three added to the hashed parts; `positionalOverrideConfirmed` also added (new on
`FixtureExistingAssignment` from E08-R1). Bumped to a `v2:` prefix as a documentation signal only —
no external consumer or persisted `v1:` fingerprint exists in this fixture family. Fourteen
regression tests added, covering every field the validator reads (including that reordering
logically-equivalent records does *not* change the fingerprint, and that a provider cannot clear
staleness by simply re-asserting the original fingerprint value).

### E08-R6 — MINOR, fixed: the fixture provenance hash excluded complete scenario source records

`rawRecordsForHash` hashed `INVALID_SCENARIOS.map((s) => s.id)` — the ten scenario *labels*, not
their match/proposal content. A scenario's facts could change completely without changing
`fixtureSha256`.

**Fix:** every scenario's full `match` and `proposal` (minus the proposal's own *derived*
`inputFingerprint` — hashing that would make the fixture hash partly depend on its own validator's
output, the circularity the brief explicitly forbids) is now included, alongside the
previously-absent valid-proposal and existing-squad fixtures. `e08-fixture-data.test.ts` was
rewritten to construct its own independent copy of this structure from the exported
builders/constants (never reusing `rawRecordsForHash` itself) and verify six distinct material
changes each actually change the hash.

### Verification after Round 3's fixes

- `npx vitest run .../e08-validation.test.ts .../e08-fixture-data.test.ts` — 92/92 passed (39
  before this round + 53 new).
- `npx vitest run src/app/dev/ui-lab/gate-e/e08-squad-proposal/ --config
  vitest.config.components.ts` — 17/17 passed, unchanged.
- `NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit` — clean, zero errors.
- `npm run lint` — 0 errors, same 3 pre-existing unrelated warnings as Round 2.
- Real local dev server + `npx playwright test e2e/ui-lab-gate-e.spec.ts --project=ui-lab-gate-e`:
  full Gate E suite, 159 passed / 1 failed — the failure is the same pre-existing, independently
  reproduced, unrelated E02 "version staleness" link failure disclosed in `BLOCKERS.md` since
  Round 2; all 18 E08 tests (17 existing + 1 new, covering the "valid alternative replaced by an
  invalid one when a material fact changes" requirement via the EXISTING candidate's real
  Alternative control) pass.
- `fixtureSha256` recomputed and updated in `candidate_manifest.json` for all four candidates
  (new value: `4756462ab02785a247fa21783de3ad6e6611c9357d2d825c3544be7cfd20cedf`) — the fixture's
  own authored facts are unchanged; only what is hashed became complete.

No BLOCKING or MAJOR finding remains open as of commit `93938df3bec7296b03e5d7f896a8f48f71b06e80`'s
remediation.

## Round 4 — assignment-graph integrity: E08-R7 through E08-R10

A further fresh-context independent source review of the Round-3 HEAD (`6fb0b268a`, which had CI,
Security, the production build, and all 160 Gate E browser tests already green) found four further
findings. Their common cause: the validator treated "protected" and "unprotected" existing
assignments as two separate worlds, each with its own partial uniqueness/referential-integrity
checks, rather than one shared assignment graph with one consistent integrity contract.

### E08-R7 — BLOCKING, fixed: a protected player could re-enter the pool through an unprotected
assignment

`poolRefs`'s construction excluded `protectedPlayerRefs` from the *newly-proposed-intentions* half
of its union, but not from the *existing-assignments* half — a player already protected into one
slot could still be reintroduced into automatic matching through an unprotected existing
assignment of the same player. Reproduced directly: in `buildExistingSquadScenario("LEAGUE")`
(`P12` protected at `slot-cb`), re-pointing the unprotected `slot-cm` assignment's `playerRef` to
`P12` let `P12` re-enter `poolRefs` with no blocking issue at all.

**Fix:** every player appearing in more than one existing assignment, where not all of those
assignments are protected, now raises `DUPLICATE_EXISTING_PLAYER_ASSIGNMENT` and is excluded from
`poolRefs` via the new `crossCategoryDuplicatePlayerRefs` set (alongside `protectedPlayerRefs`,
which the existing-assignments half of `poolRefs` now also explicitly excludes). Pure
protected+protected duplication keeps its own, already-existing, already-tested
`DUPLICATE_PROTECTED_ASSIGNMENT` code unchanged — the new check explicitly skips any player whose
duplicate assignments are *all* protected, so the same fact is never reported under two codes.
Four regression tests added (`E08-R7` describe block).

### E08-R8 — BLOCKING, fixed: duplicate slot ownership went undetected

The per-slot result-building loop used `protectedAssignments.find((a) => a.slotId === slot.slotId)`
— if two *different* protected players both claimed the same slot, `.find()` silently returned
only the first, and the second simply never appeared in validation at all (only in the unfiltered
`preservedAssignments` list). No check of any kind existed for duplicate *slot* ownership —
only the existing, unrelated, player-keyed `DUPLICATE_PROTECTED_ASSIGNMENT` check. Reproduced
directly: adding a second protected assignment (`P02`) at `slot-gk` (already protected to `P01`)
produced no blocking issue at all.

**Fix:** every formation slot claimed by more than one existing assignment — protected+protected,
protected+unprotected, or unprotected+unprotected — now raises `DUPLICATE_EXISTING_SLOT_ASSIGNMENT`
naming the slot and every conflicting player. The conflicted slot is also excluded from
`openRequiredSlots`, so the canonical matcher can never silently "resolve" a slot whose real
existing ownership is itself unverified. A separate, new check also catches an existing assignment
naming a slot id that isn't part of the match's real formation at all
(`UNKNOWN_EXISTING_ASSIGNMENT_SLOT`) — previously silently ignored, with no equivalent check
existing before. Five regression tests added (`E08-R8` describe block).

### E08-R9 — MAJOR, fixed: an unknown unprotected assignment reference could reach the matcher

The pre-existing unprotected-assignee eligibility loop had `if (!participant) continue;` — a
silent skip with no issue raised. The unverified reference could still pass every subsequent
filter and reach `declaredPositionsOf(participantByRef.get(ref)!)` in candidate construction — a
real `undefined!` runtime-exception risk, not merely a theoretical one, since nothing upstream of
that line actually guaranteed the reference resolved.

**Fix:** a new graph-level check (`unknownExistingAssignmentPlayerRefs`) identifies every
unprotected existing assignment referencing an unknown participant, raises
`UNKNOWN_EXISTING_ASSIGNMENT_PLAYER`, and excludes the reference from `poolRefs`. (A protected
assignment with the same problem keeps its own, already-existing `UNKNOWN_PROTECTED_PLAYER` code
— the new check explicitly skips players whose only assignments are protected, to avoid a double
report.) After this fix, every path that can add a ref to `poolRefs` is provably gated by a known-
participant check, so the later non-null assertion is never actually unsafe. Four regression
tests added (`E08-R9` describe block), including two using
`expect(() => validateSquadProposal(...)).not.toThrow()` directly, not merely inferring safety
from the absence of an exception.

### E08-R10 — MAJOR, fixed: `ALTERNATIVE_TO` accepted a target with no real existing assignment

The `ALTERNATIVE_TO` check only verified that `alternativeToPlayerRef` was present and did not
name a *protected* assignment — a target that was a real, known player with no existing assignment
at all (or a self-referential, unknown, or ambiguous one) was accepted as "just an ordinary
alternative" the moment it passed the protected check.

**Fix:** every `ALTERNATIVE_TO` target is now resolved against the real existing-assignment graph,
in order: missing reference (`MISSING_ALTERNATIVE_REFERENCE`, unchanged), self-replacement
(`SELF_REPLACEMENT` — the target equals the proposer), unknown target participant
(`UNKNOWN_ALTERNATIVE_TARGET`), a protected target (`PROTECTED_ASSIGNMENT_VIOLATION`, unchanged),
no existing assignment at all (`ALTERNATIVE_TARGET_NOT_ASSIGNED`), or more than one existing
(necessarily unprotected, by this point in the checks) assignment (`AMBIGUOUS_ALTERNATIVE_TARGET`
— the graph-level `DUPLICATE_EXISTING_PLAYER_ASSIGNMENT` check already reports the underlying
duplicate independently; this rejects the alternative itself without arbitrarily picking one of
the ambiguous assignments). A replacement player's own eligibility and suitability are unaffected
— `ALTERNATIVE_TO` never bypassed L2/L3/L4 and still does not. Eight regression tests added
(`E08-R10` describe block).

### Shared fix (section 8): one assignment-graph validation stage, not four patches

All four findings are fixed by one shared stage, added once near the top of
`validateSquadProposal()`, before L1: `knownSlotIds`, `assignmentsBySlotId`, and
`assignmentsByPlayerRef` (built once via a new `groupBy()` helper, never relying on insertion
order or "first match" as a conflict-resolution policy) are computed from the complete
`match.existingAssignments` array, and every one of the checks above reads from these same three
structures. `ALTERNATIVE_TO` resolution (E08-R10) reuses `assignmentsByPlayerRef` directly rather
than introducing a second, competing notion of "is this player assigned."

A fourth new describe block, "assignment-graph invariants," explicitly re-proves the five
invariants section 8/10 calls out (player uniqueness, slot uniqueness, player referential
integrity, slot referential integrity, alternative-target resolution) across protected and
unprotected combinations together in the same tests, rather than treating them as separate worlds.

### Verification after Round 4's fixes

- `npx vitest run .../e08-validation.test.ts .../e08-fixture-data.test.ts` — 117/117 passed (92
  before this round + 25 new: 4 for E08-R7, 5 for E08-R8, 4 for E08-R9, 8 for E08-R10, plus 4
  cross-cutting invariant tests).
- `npx vitest run src/app/dev/ui-lab/gate-e/e08-squad-proposal/ --config
  vitest.config.components.ts` — 17/17 passed, unchanged (no UI-visible fields needed — every new
  blocking-issue code already renders through the existing, generic `E08IssueList`).
- `NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit` — clean, zero errors.
- `npm run lint` — 0 errors, same 3 pre-existing unrelated warnings as prior rounds.
- `npm test` (full project) — 646 node test files / 7112 tests passed; 221 component test files /
  1441 tests passed (up from 7087/1441).
- `npm run validate -- --fast` — all 13 steps passed.
- Real local dev server + `npx playwright test e2e/ui-lab-gate-e.spec.ts --project=ui-lab-gate-e`:
  full Gate E suite, 159 passed / 1 failed — the failure is the same pre-existing, independently
  reproduced, unrelated E02 "version staleness" link failure disclosed in `BLOCKERS.md` since
  Round 2; all 18 E08 tests pass, unchanged.
- No fixture source data changed this round (`e08-fixture-data.ts` is untouched — confirmed by
  diff), so `fixtureSha256` is unchanged from Round 3's value.
- Diff scope independently re-verified: `git diff --name-only` against this PR's base is 100%
  confined to `src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-validation.ts` and
  `src/app/dev/ui-lab/gate-e/e08-squad-proposal/__tests__/e08-validation.test.ts` for this round.

No BLOCKING or MAJOR finding remains open as of this round's commit.

## Round 5 — PR #867 remediation: E08-R11 and E08-R12 (test-first process)

A further fresh-context independent source review of the Round-4 HEAD (`58ab7e73b`, with CI,
Security, the production build, and all 159 Gate E browser tests already green) found two further
findings. Both are the same recurring shape this PR has closed four times already: a fact the
validator *computed* (for a protected assignment's integrity, or for whether a requested
replacement actually happened) was never let to *affect the disposition*. Both were reproduced
against the actual Round-4 code with a failing test before any fix was written (the brief's
explicit test-first requirement), confirming each finding was still real at the reviewed HEAD
before touching any source file.

### E08-R11 — BLOCKING, fixed: a protected assignment occupying a `FREE` slot was never validated

The per-slot result loop that calls `validateProtectedAssignment()` only ever iterates
`requiredSlots` — which excludes `FREE` slots by construction (`deriveExactTargetRole()` returns
`null` unconditionally for `roleType === "FREE"`, `slot-target.ts:75`). A protected assignment
placed on a `FREE` slot (a legitimate, manual-only placement — e.g. a utility bench role with no
exact target position) was therefore **never visited by any eligibility or integrity check at
all** — not availability, not same-round conflict, not League/Event eligibility, not the
unknown-participant check, not the duplicate-protected-assignment check. Reproduced directly:
patching a fixture so a protected assignment's player (`P09`) becomes `availableForMatch: false`
on a `FREE` slot, with nothing else changed, still returned `VALID_ALTERNATIVE`.

**Fix applied:** `validateProtectedAssignment()`'s `targetRole` parameter is now
`CanonicalTacticalPosition | null`. Every check that does not depend on an exact target role —
unknown participant, duplicate protected assignment, the `matchEligibilityFor()` gate — runs
identically regardless of whether `targetRole` is real or `null`; only the positional-suitability
classification at the end is skipped when `targetRole` is `null`, resolving
`MANUAL_OVERRIDE_AUTHORISED` (never `VALID`, which this contract reserves for an actual
automatic-eligibility classification — a `FREE` slot has no suitability question to ask, so none
is invented). A new validation stage in `validateSquadProposal()`, placed right after formation-
slot classification (so `freeFormationSlotIds` is already known) and before `openRequiredSlots` is
built, runs every protected assignment whose slot is in `freeFormationSlotIds` through this same
function with `targetRole: null` — one integrity/eligibility implementation, reused, not a second
one. Results are exposed on the new `ProposalValidationOutcome.freeSlotProtectedAssignments: SlotValidationResult[]`
field, deliberately excluded from `requiredExactSlotCount`/`coveredSimultaneously`/
`unresolvedSlotCount`/`slotResults` — a `FREE` slot was never part of exact coverage and this
round does not change that. New UI component `E08FreeSlotAssignments` (`e08-proposal-panel.tsx`)
renders these, reusing the existing `PROTECTED_STATUS_TONE`/`PROTECTED_STATUS_EXPLANATION` maps
from Round 3's `E08ExactSlotValidation` work; wired into all three views that can show protected
assignments (`valid`, `invalid`, `existing`). Eight regression tests added
(`e08-validation.test.ts`, "E08-R11" describe block, R11.1–R11.8), covering: unavailable (blocks),
unknown participant (blocks without throwing), same-round conflict (blocks), League ineligibility
(blocks), Event ineligibility (blocks), a genuinely valid manual placement (preserved,
`MANUAL_OVERRIDE_AUTHORISED`, `tier: null`), a mixed exact+FREE formation still resolving
`VALID_ALTERNATIVE` when both halves are legitimately clean, and duplicate protected ownership
spanning an exact slot and a `FREE` slot together (both instances raise
`DUPLICATE_PROTECTED_ASSIGNMENT`, consistent with the existing multi-exact-slot case). Five
component tests added (`e08-proposal-panel.test.tsx`, new file) proving `E08FreeSlotAssignments`
itself renders nothing when there is no such assignment, and renders the valid/invalid cases with
the correct status text — since none of the four shipped candidates currently exercise a `FREE`-
slot protected assignment, these exercise the UI directly against real computed
`ProposalValidationOutcome`s rather than leaving the new component unverified.

### E08-R12 — MAJOR, fixed: `ALTERNATIVE_TO` structural validity did not prove the replacement
actually happened

Round 4's E08-R10 fix proved an `ALTERNATIVE_TO` intention names a real, unprotected, unambiguous
existing assignment — it never checked that the matcher's actual resolution *honoured* that
request. Both the proposer and the original target remain ordinary eligible candidates to
`matchSlotsToCandidates()`, which is free to leave the original assignee in place (a stronger
suitability tier can legitimately win the slot back) or place the proposer in a completely
different slot — either way, the proposal could still reach `VALID_ALTERNATIVE` despite the
specific substitution it explicitly asked for never occurring, with no disclosure that it didn't
happen. Reproduced directly: an `ALTERNATIVE_TO` intention from a `PLAUSIBLE`-tier proposer
targeting a `NATURAL`-tier unprotected incumbent at `CM`, where the incumbent legitimately keeps
the slot via the real suitability tiering, returned `VALID_ALTERNATIVE` with no issue mentioning
the rejected substitution at all.

**Fix applied:** a new check, run once `slotResults` is fully built (after the per-slot matching
loop, before the disposition is computed), walks every surviving `ALTERNATIVE_TO` intention,
resolves the target's real slot from the existing-assignment graph (never a slot invented from the
proposer's own broad, unsided `roleIntention`), and compares it against that slot's actual
`resolvedPlayerRef`. A match (the proposer now occupies the target slot) is the only fulfilled
case; anything else raises a new blocking issue, `ALTERNATIVE_TARGET_NOT_REPLACED`, with a specific,
honest reason selected from: proposer ineligible, target slot not an automatically resolvable
exact slot (e.g. the target's assignment sits on a `FREE` slot — manual-only, never auto-matched,
so this kind of `ALTERNATIVE_TO` can structurally never be fulfilled by this validator, and is
always and correctly reported as such), proposer below the automatic-suitability threshold, the
original incumbent's assignment retained, a different player occupying the slot instead, the
proposer assigned elsewhere instead, or the slot simply remaining unresolved. Nine regression
tests added (`e08-validation.test.ts`, "E08-R12" describe block, R12.1–R12.10, two combined into
one test): fulfilled replacement (deterministic via tier dominance — a `PLAUSIBLE`-tier incumbent
vs. a `NATURAL`-tier replacement, not the `fnv1a` tie-break hash), replacement landing in a
different slot entirely, the original retained via tier dominance, insufficient suitability,
regression checks for the three structurally-rejected target cases (protected / unknown-or-
not-assigned / self-replacement), multiple conflicting alternatives targeting the same incumbent,
ordinary `INCLUDE` intentions unaffected, and confirmation that provider-claimed
`claimedEligible`/`claimedReadyToApply`/`claimedFormationCoverage` fields cannot override the real
check. Five component tests added (`e08-proposal-panel.test.tsx`) proving `E08ProposedChanges`
renders "Requested replacement of X" with either "Replacement fulfilled — now occupies `<slot>`."
or the specific unfulfilled reason text, against real computed outcomes for both the fulfilled and
unfulfilled cases (deterministic via the same tier-dominance technique).

### Fresh independent final review (post-implementation, before this record was written)

Per the brief's explicit requirement, a fresh read of the final `e08-validation.ts` was performed
after implementing both fixes — not merely trusting the green regression suite — focused on
whether the central invariant holds across combinations of: protected vs. unprotected assignment,
exact vs. `FREE` formation slot, valid vs. invalid match eligibility, `INCLUDE` vs.
`ALTERNATIVE_TO`, and structural proposal validity vs. actual matching result. No additional path
to a false `VALID_ALTERNATIVE` was found. Specifically checked and confirmed safe:

- A protected assignment on a slot that is itself invalid geometry or a duplicate slot id (neither
  `FREE` nor in `requiredSlots`) never reaches `validateProtectedAssignment()` at all — but this is
  provably harmless, because `INVALID_FORMATION_SLOT_GEOMETRY`/`DUPLICATE_FORMATION_SLOT_ID` are
  pushed unconditionally for that slot regardless of what sits on it, so the proposal is already
  blocked and can never reach `VALID_ALTERNATIVE` through that gap.
- `deriveExactTargetRole()` returns `null` for `roleType === "FREE"` unconditionally (line 75, not
  conditional on grid coordinates) — so a slot can never be classified as both a `FREE` slot and a
  member of `requiredSlots`, ruling out the hypothesised edge case of a protected `FREE`-slot
  assignment being validated twice (once as exact, once as `FREE`) and producing two independent,
  possibly-inconsistent results.
- An `ALTERNATIVE_TO` target whose real existing assignment sits on a `FREE` slot structurally can
  never resolve "fulfilled" — `slotResults` never contains a `FREE` slot id (only `requiredSlots`
  populate it), so `resolvedOccupant` is always `null` and `targetRequiredSlot` is always
  `undefined` for such a target, deterministically producing the "not an automatically resolvable
  exact slot" blocking reason on every such attempt. Safe-direction (always blocks, never passes),
  confirmed not a gap.
- Unprotected existing assignments sitting on a `FREE` slot are unaffected by, and do not need,
  this round's new `FREE`-slot stage: `ineligibleExistingAssigneeRefs` already checks every
  unprotected existing assignment's eligibility regardless of which slot it occupies (this predates
  Round 5), so an ineligible unprotected assignee on a `FREE` slot was already correctly blocked
  before this round.

Two disclosed, non-blocking observations from this review are recorded in `BLOCKERS.md` rather
than fixed in this round, because neither affects whether the central invariant holds (both are
safe-direction or cosmetic, and fixing either would expand this round's scope beyond E08-R11/R12
as briefed):

1. An unprotected existing assignment occupying a `FREE` slot is eligibility-checked (as above) but
   never surfaced in any per-slot output structure (`slotResults` is exact-slot-only;
   `freeSlotProtectedAssignments` is protected-only) — a UI completeness gap, not a safety gap.
2. When an `ALTERNATIVE_TO` proposer is already ineligible for the match, both the existing L2
   eligibility check and the new E08-R12 fulfillment check independently raise a blocking issue for
   the same root cause (`NOT_ELIGIBLE_FOR_MATCH` and `ALTERNATIVE_TARGET_NOT_REPLACED`) — a
   redundant message, not a correctness defect; the proposal is correctly blocked either way.

### Verification after Round 5's fixes

- `npx vitest run .../e08-validation.test.ts .../e08-fixture-data.test.ts` — 135/135 passed (117
  before this round + 17 new: eight E08-R11, nine E08-R12/R12-combined).
- `npx vitest run src/app/dev/ui-lab/gate-e/e08-squad-proposal/ --config
  vitest.config.components.ts` — 22/22 passed (17 before this round + 5 new, in the new
  `e08-proposal-panel.test.tsx`).
- `NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit` — clean, zero errors.
- `npm run lint` — 0 errors, same 3 pre-existing unrelated warnings as every prior round.
- `npm run terminology:check` — no violations.
- `npm test` (full project) — 646 node test files / 7130 tests passed (up from 7112); 222 component
  test files / 1446 tests passed (up from 1441).
- `npm run validate -- --fast` — all 13 steps passed (the arm64 policy-verify Wasm-hash DRIFT line
  is the known, documented ARR-0037 cross-architecture advisory, not a failure — `validate`'s own
  summary reports `PASSED`).
- Real local dev server + `npx playwright test e2e/ui-lab-gate-e.spec.ts --project=ui-lab-gate-e`:
  full Gate E suite, 159 passed / 1 failed — the failure is the same pre-existing, independently
  reproduced, unrelated E02 "version staleness" link failure disclosed in `BLOCKERS.md` since
  Round 2; all 18 E08 Playwright tests pass, unchanged.
- No fixture source data changed this round (`e08-fixture-data.ts` is untouched — confirmed by
  diff), so `fixtureSha256` is unchanged from Round 3/4's value.
- Diff scope independently re-verified: `git diff --name-only` against this PR's base is confined
  to `e08-validation.ts`, `e08-fixture-types.ts`, `e08-proposal-panel.tsx`, the three view files
  (`valid`/`invalid`/`existing`), `e08-validation.test.ts`, the new `e08-proposal-panel.test.tsx`,
  and this round's documentation updates — no production domain, Event, League, selection, or
  position-domain source file touched.

No BLOCKING or MAJOR finding remains open as of this round's commit.

## Round 6 — PR #867 remediation: E08-R13 and E08-R14 (test-first process)

A sixth fresh-context independent source review of the Round-5 HEAD (`9f04fd4b1`, with CI,
Security, the production build, and all 159 Gate E browser tests already green, and the Visual
Authority Gate correctly `AWAITING_APPROVAL`) found two further findings. Both were reproduced
with a failing test against the actual Round-5 code before any fix was written (test-first, per
this round's brief). Both fixed.

### E08-R13 — BLOCKING, fixed: a completely empty formation could resolve `VALID_ALTERNATIVE`

`NO_EXACT_FORMATION_CONTEXT`'s guard condition was `requiredSlots.length === 0 && match.slots.length
> 0` — the `match.slots.length > 0` half excluded the one case it most needed to catch: a totally
empty formation (zero formation slots at all). With zero slots, `requiredSlots` is trivially empty,
`slotResults` is trivially empty, and the matcher correctly asserts nothing — but because
`match.slots.length` was also `0`, the guard never fired, leaving zero blocking issues and zero
warnings. Reproduced directly: an otherwise-valid League match with `slots: []` and no proposed
intentions returned `VALID_ALTERNATIVE`, despite validating nothing at all — a textbook case of an
absence of data being misread as successful validation, the exact failure mode `requiredSlots.length
=== 0` already existed to prevent for an all-`FREE` or all-invalid formation, just gated behind a
condition that excluded the empty case specifically.

**Fix applied:** removed the `match.slots.length > 0` condition entirely — `requiredSlots.length
=== 0` is now the sole, unconditional trigger for `NO_EXACT_FORMATION_CONTEXT`, regardless of
*why* it is zero (a genuinely empty formation, an all-`FREE` formation, a formation composed only
of invalid/contradictory-geometry slots, a formation composed only of duplicate slot ids, or any
combination of these). `coveredSimultaneously` (`unresolvedSlotCount === 0 && requiredSlots.length
> 0`) already correctly excluded this case — it was never the source of the bug, and needed no
change; this is noted explicitly here rather than silently assumed, since the brief required
checking it directly. Six regression tests added (`e08-validation.test.ts`, "E08-R13" describe
block): a completely empty formation with no intentions (the real reproduction — fails before the
fix, passes after); the same with otherwise-eligible proposed intentions (proving the proposal's
own apparent eligibility can never compensate for an absent formation); an all-`FREE` formation
(confirmatory — already correctly blocked before this fix, since `match.slots.length > 0` held);
a formation where every slot is relabelled to `DEFENSIVE_MIDFIELDER` — a depth no cell in this
7-a-side formation's four rows (GK/DEF/MID/FWD) satisfies, so every slot becomes contradictory with
none `FREE` (confirmatory); a normal, fully-covered valid formation still resolving
`VALID_ALTERNATIVE` (regression, proving the fix didn't overreach); and an explicit assertion that
an empty formation never reports `coveredSimultaneously: true`.

### E08-R14 — MINOR, fixed: the `FREE`-slot `MANUAL_OVERRIDE_AUTHORISED` explanation implied a
suitability assessment that never happened

`E08FreeSlotAssignments` (added in Round 5, E08-R11) reused the exact-slot
`PROTECTED_STATUS_EXPLANATION` map verbatim, so a valid `FREE`-slot protected assignment rendered:
*"Protected assignment — a manual placement below the automatic threshold, authorised per the
team's position rules."* This is accurate for an exact slot (a real tier was computed and found
below the automatic-eligibility threshold) but false for a `FREE` slot — `validateProtectedAssignment()`'s
`targetRole: null` branch (Round 5) never calls `classifyExactSuitability()` at all, so there is no
threshold, no tier, and no suitability assessment of any kind for a `FREE` slot to be "below."

**Fix applied:** a new, `FREE`-slot-specific explanation map (`FREE_SLOT_STATUS_EXPLANATION`,
spread from `PROTECTED_STATUS_EXPLANATION` with only the `MANUAL_OVERRIDE_AUTHORISED` entry
overridden) is used by `E08FreeSlotAssignments` in place of the shared map; the exact-slot renderer
(`E08ExactSlotValidation`) is untouched and keeps its original, still-accurate ADR-0129 wording.
The new wording — *"Protected manual assignment. Match eligibility verified. No exact positional
suitability assessment applies."* — names only what actually happened (participant-integrity and
match-eligibility checks) and explicitly disclaims the suitability assessment that did not occur,
per the brief's exact required wording. No validation status or logic changed — this is a
presentation-only fix, as the brief required. The existing test asserting the old, incorrect
wording for a `FREE` slot was replaced (not merely supplemented) with an assertion of the new
wording plus an explicit `queryByText(/below the automatic threshold/i)).not.toBeInTheDocument()`
check; the existing "invalid `FREE`-slot assignment still shows 'requires manual review'" test was
left unchanged (that status's wording was never part of this finding). One new regression test
added (`e08-proposal-panel.test.tsx`, new describe block) proving an exact-slot `DEVELOPMENTAL`-tier
protected assignment (`P04`, CM-primary, protected at `slot-st` — `CM→ST` scores `45`, a real,
deterministic `DEVELOPMENTAL`-tier, non-automatically-eligible case from the suitability matrix,
confirmed by direct computation before writing the test) still renders the original "below the
automatic threshold" wording via `E08ExactSlotValidation`, unaffected by the `FREE`-slot wording
change.

### Fresh independent final review (post-implementation, before this record was written)

Per the brief's explicit requirement, the final `e08-validation.ts` was re-read after implementing
both fixes, checking specifically: **every `VALID_ALTERNATIVE` must have at least one required
exact slot, complete simultaneous coverage, no blocking issues, no unresolved required conditions,
and no unfulfilled replacement intentions** — with particular attention to zero-length collections,
empty candidate pools, `FREE`-only formations, and other places an absence of data could be
misread as successful validation. No additional gap was found. Specifically checked and confirmed
safe:

- `requiredSlots.length === 0` is now the *only* condition gating `NO_EXACT_FORMATION_CONTEXT`, and
  it is unconditional — there is no remaining code path that can leave it empty without the check
  firing, regardless of which combination of empty/`FREE`/invalid/duplicate slots produced that
  emptiness.
- Since `VALID_ALTERNATIVE` requires `blockingIssues.length === 0`, and `requiredSlots.length === 0`
  now always contributes a blocking issue, `VALID_ALTERNATIVE` necessarily implies
  `requiredSlots.length > 0` — the first clause of the invariant holds by construction, not by
  convention.
- `coveredSimultaneously`'s own `requiredSlots.length > 0` clause means it can never be `true` when
  there are zero required slots, independent of the `NO_EXACT_FORMATION_CONTEXT` fix — confirmed
  consistent, not merely assumed.
- A formation where `distinctSlots` itself becomes empty (every formation slot shares a single
  duplicated id, so every one is excluded by the `duplicateSlotIds` filter) still correctly blocks
  twice over: `DUPLICATE_FORMATION_SLOT_ID` (pre-existing, E08-R3) and now also
  `NO_EXACT_FORMATION_CONTEXT` (this round) — both unconditional, no interaction risk between them.
- A slot that is both conflicted (`DUPLICATE_EXISTING_SLOT_ASSIGNMENT`, E08-R8) and happens to have
  one of its two conflicting assignments be `protected: true` is still rendered as "resolved" by
  the per-slot protected-assignment branch (pre-existing Round-4 behaviour, not touched this round)
  — but `DUPLICATE_EXISTING_SLOT_ASSIGNMENT` is pushed unconditionally at the graph-integrity stage
  regardless, so `blockingIssues.length > 0` already holds and `VALID_ALTERNATIVE` is already
  impossible for that proposal. Confirmed this is pre-existing, already-reviewed Round 4 design —
  not a new gap, and out of this round's scope to change.
- E08-R14 is presentation-only: `FREE_SLOT_STATUS_EXPLANATION` is read only by
  `E08FreeSlotAssignments`'s rendering, never by `validateSquadProposal()` or any status/tier
  computation — it cannot affect `disposition`, `blockingIssues`, or any other outcome field, by
  construction (grep-confirmed: zero references outside the one new component).

No further findings. No additional remediation round is warranted.

### Verification after Round 6's fixes

- `npx vitest run .../e08-validation.test.ts .../e08-fixture-data.test.ts` — 141/141 passed (135
  before this round + 6 new E08-R13 tests).
- `npx vitest run src/app/dev/ui-lab/gate-e/e08-squad-proposal/ --config
  vitest.config.components.ts` — 23/23 passed (22 before this round + 1 new E08-R14 regression
  test, plus the existing `E08FreeSlotAssignments` "valid" test updated in place for the new
  wording).
- `NODE_OPTIONS=--max-old-space-size=6144 npx tsc --noEmit` — clean, zero errors.
- `npm run lint` — 0 errors, same 3 pre-existing unrelated warnings as every prior round.
- `npm run terminology:check` — no violations.
- `npm test` (full project) — 646 node test files / 7136 tests passed (up from 7130); 222 component
  test files / 1447 tests passed (up from 1446).
- `npm run validate -- --fast` — all 13 steps passed.
- Real local dev server + `npx playwright test e2e/ui-lab-gate-e.spec.ts --project=ui-lab-gate-e`:
  first full run showed 11 failures, all in `E04`/`E05` areas this round never touched, with
  suspiciously long durations (40-50s vs. <2s for passing tests) — diagnosed as transient
  resource-contention after the immediately-preceding full `npm test` run (a documented pattern in
  this environment), not a real regression. Confirmed by re-running all 36 tests in those two
  `describe` blocks in isolation with `--workers=1`: all 36 passed. A second full-suite run came
  back clean at 159 passed / 1 failed — the same pre-existing, disclosed, unrelated E02 "version
  staleness" failure; all 18 E08 Playwright tests passed, unchanged.
- No fixture source data changed this round (`e08-fixture-data.ts` is untouched — confirmed by
  diff), so `fixtureSha256` is unchanged from Round 3/4/5.
- Diff scope independently re-verified: `git diff --name-only` against this PR's base is confined
  to `e08-validation.ts`, `e08-proposal-panel.tsx`, `e08-validation.test.ts`,
  `e08-proposal-panel.test.tsx`, and this round's documentation updates — no production domain,
  Event, League, selection, or position-domain source file touched; no E06/E07/E08-adjacent fixture
  builder changed.

No BLOCKING or MAJOR finding remains open as of this round's commit.

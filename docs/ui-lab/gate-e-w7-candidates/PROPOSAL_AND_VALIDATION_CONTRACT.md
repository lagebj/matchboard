# Gate E W7 (E08) — Proposal and validation contract

Source: `src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-types.ts` (types) and
`e08-validation.ts` (pipeline). Fixture-local only — never imported by production code, never a
replacement for `src/lib/ai/contracts.ts`'s `advisorResponseSchema`.

## Separation of concerns (section 5)

1. **Proposal** — `SquadProposalPayload`/`ProposedPlayerIntention`. Advisory. Unsided role
   intentions, rationale, evidence, inclusion/alternative requests. Never a real assignment.
2. **Canonical eligibility** — real/real-equivalent match-specific rules (availability, same-round
   conflict, rotation path / core team, squad membership). See `ELIGIBILITY_AUTHORITY_MATRIX.md`.
3. **Exact-slot suitability** — `deriveExactTargetRole()` + `classifyExactSuitability()` +
   `matchSlotsToCandidates()`, the real canonical functions, never re-implemented.
4. **Coach decision** — `validateSquadProposal()` never writes anything; the UI's "Apply proposal"
   control is permanently disabled with an explanation (section 8/18).

## Pipeline (L1–L6, section 7)

`validateSquadProposal(match, proposal)`:

- **Context check** — a `matchRef` mismatch returns `UNVERIFIABLE` immediately; nothing else runs.
- **Staleness check** — `inputFingerprint` vs. `computeFixtureFingerprint(match)`; a mismatch forces
  disposition `STALE` after the rest of the pipeline still runs (so the UI can show *why* it's
  stale, never hiding information, per section 10's "reflected honestly").
- **Assignment-graph integrity (PR #867 remediation, Round 4 — E08-R7/R8/R9/R10)** — runs once,
  before L1, over the COMPLETE existing-assignment graph (protected and unprotected together),
  indexed both by slot id and by player ref (`groupBy()`). This is the integrity boundary the
  rest of the pipeline builds on:
  - **Unknown slot** (`UNKNOWN_EXISTING_ASSIGNMENT_SLOT`) — an existing assignment naming a slot
    id outside this match's real formation; never silently ignored, never given a fallback slot.
  - **Duplicate slot ownership** (`DUPLICATE_EXISTING_SLOT_ASSIGNMENT`, E08-R8) — more than one
    existing assignment (any protected mix: protected+protected, protected+unprotected,
    unprotected+unprotected) claims the same real slot. Previously only caught via `.find()`
    silently picking "the first one" in the per-slot result loop — two *different* protected
    players claiming one slot was entirely undetected. The conflicted slot is also excluded from
    `openRequiredSlots`, so the matcher can never silently "resolve" a slot whose real ownership
    is itself unverified.
  - **Unknown existing-assignment player** (`UNKNOWN_EXISTING_ASSIGNMENT_PLAYER`, E08-R9) — an
    unprotected existing assignment referencing a participant this match does not know about.
    (A protected assignment with the same problem keeps its own, already-existing
    `UNKNOWN_PROTECTED_PLAYER` code — not duplicated here.) Previously silently `continue`d past,
    and the unverified reference could still reach `declaredPositionsOf(participantByRef.get(ref)!)`
    downstream — a real `undefined!` runtime-exception risk, now structurally impossible: every
    path that can add a ref to the matching pool now excludes this set.
  - **Duplicate player ownership** (`DUPLICATE_EXISTING_PLAYER_ASSIGNMENT`, E08-R7) — a player
    holds more than one existing assignment where NOT all of them are protected (protected+
    unprotected, or unprotected+unprotected). Pure protected+protected duplication keeps its own,
    already-existing `DUPLICATE_PROTECTED_ASSIGNMENT` code (unaffected). Previously, a player
    already protected into one slot could still be reintroduced into the matching pool through an
    unprotected existing assignment of the same player — `protectedPlayerRefs` was only excluded
    from the *proposed-intentions* half of `poolRefs`'s construction, never the *existing-
    assignments* half.
- **L1 structure** — every rejection pushes BOTH a `rejectedIntentions` entry AND a blocking issue
  (PR #867 remediation, E08-R2 — previously an unknown reference or missing field only recorded a
  `rejectedIntentions` entry, so a structurally invalid proposal could still reach
  `VALID_ALTERNATIVE` if its remaining intentions happened to cover every slot). Checked in order:
  missing required field (`MISSING_REQUIRED_FIELD`), unknown player reference
  (`UNKNOWN_PLAYER_REFERENCE`), duplicate reference (`DUPLICATE_PROPOSED_PLAYER`), an invalid
  `requestedAction` value (`INVALID_REQUESTED_ACTION`), an unsupported role intention per the real
  `isSourceRole()` from `@/domain/positions/roles` (`UNSUPPORTED_ROLE_INTENTION` — never a
  reinvented taxonomy; `"W"` remains valid), and for `ALTERNATIVE_TO`, now resolved against the
  real existing-assignment graph (PR #867 remediation, Round 4 — E08-R10): a missing
  `alternativeToPlayerRef` (`MISSING_ALTERNATIVE_REFERENCE`), self-replacement
  (`SELF_REPLACEMENT` — the target equals the proposer), an unknown target participant
  (`UNKNOWN_ALTERNATIVE_TARGET`), a target naming a protected assignment
  (`PROTECTED_ASSIGNMENT_VIOLATION`, unchanged), a target with no existing assignment at all
  (`ALTERNATIVE_TARGET_NOT_ASSIGNED` — previously accepted as "just an ordinary alternative" the
  moment it wasn't protected), or a target with more than one existing (necessarily unprotected,
  by this point) assignment (`AMBIGUOUS_ALTERNATIVE_TARGET` — the graph-level duplicate check
  above already reports the underlying duplicate independently; this rejects the *alternative
  itself* without re-deciding which assignment it meant). Missing evidence/rationale remains a
  warning, never blocking.
- **L2 match eligibility** — availability, same-round conflict (League), then context-specific
  eligibility (`leagueEligibility()` / `eventEligibility()`), via the single `matchEligibilityFor()`
  gate. `eventEligibility()` is a positive allowlist (PR #867 remediation, E08-R4): only `"SQUAD"`
  or `"HELPER"` ever grants participation; the previous negative check against `"NONE"` failed OPEN
  for `undefined`/any unrecognised value. This same gate now ALSO runs over every pre-existing
  **unprotected** assignee (independent-review fix, pre-#867) and every **protected** assignment
  (E08-R1, below) — not only newly proposed players.
- **L3/L4 exact suitability + simultaneous coverage** — every formation slot is classified first
  (PR #867 remediation, E08-R3): a duplicate slot id (`DUPLICATE_FORMATION_SLOT_ID`), a deliberate
  `FREE` slot (manual-only, excluded from `requiredSlots`, listed in `freeFormationSlotIds`, never
  an error), a valid exact slot, or an invalid one (contradictory roleType/geometry or an
  out-of-range coordinate — `INVALID_FORMATION_SLOT_GEOMETRY`, listed in `invalidFormationSlotIds`,
  always its own blocking issue, never silently excluded the way an invalid slot previously was).
  Protected slots are then validated (E08-R1, below) and excluded from the open set passed to
  `matchSlotsToCandidates()`; the remaining open slots and the eligible candidate pool go through
  it exactly once. An unresolved required slot is always `NO_ELIGIBLE_CANDIDATE_FOR_SLOT`
  (blocking) — never silently left out of the disposition. `requiredSlots.length === 0` is itself
  always `NO_EXACT_FORMATION_CONTEXT` (blocking), unconditionally (PR #867 remediation, Round 6 —
  E08-R13): previously this also required `match.slots.length > 0`, which excluded a completely
  empty formation (zero slots at all) — the one case this check most needed to catch, since with
  zero slots there is nothing else to raise a blocking issue at all. The fixed condition is now the
  only one that matters, regardless of *why* `requiredSlots` is empty: a genuinely empty formation,
  an all-`FREE` formation, a formation of only invalid/contradictory slots, a formation of only
  duplicate slot ids, or any combination. `coveredSimultaneously`'s own `requiredSlots.length > 0`
  clause was already correct and needed no change.
  - **Protected-assignment validation (E08-R1; `targetRole: null` path added E08-R12-adjacent,
    Round 5 — E08-R11)** — `validateProtectedAssignment()` separates preservation (never
    automatically reassigned — unchanged) from validation (still eligible, non-duplicate,
    positionally defensible — new). Checks, in order: unknown participant
    (`UNKNOWN_PROTECTED_PLAYER`, status `UNVERIFIABLE`), duplicate protected assignment — one
    player protected into two exact slots (`DUPLICATE_PROTECTED_ASSIGNMENT`, status `INVALID`),
    the same `matchEligibilityFor()` gate as L2 (`PROTECTED_ASSIGNMENT_INELIGIBLE`, status
    `INVALID`), then — only when `targetRole` is a real `CanonicalTacticalPosition`, not `null` —
    positional suitability against ADR-0129's manual-override ladder: `NATURAL`/`STRONG`/
    `PLAUSIBLE` → status `VALID`; `DEVELOPMENTAL` → status `MANUAL_OVERRIDE_AUTHORISED` (a
    legitimate manual placement, no confirmation required, never blocking); `UNSUPPORTED` →
    `MANUAL_OVERRIDE_AUTHORISED` only with the fixture's own explicit
    `FixtureExistingAssignment.positionalOverrideConfirmed: true` (never invented), otherwise
    `PROTECTED_ASSIGNMENT_UNSUPPORTED_POSITION` and status `INVALID`. Before E08-R1, a protected
    assignment's classification was computed for display only and could never affect
    `blockingIssues`/`disposition` at all.
  - **`FREE`-slot protected-assignment validation (PR #867 remediation, Round 5 — E08-R11)** — a
    protected assignment occupying a `FREE` slot was never visited by the loop above at all (it
    only iterates `requiredSlots`, which excludes `FREE` by construction), so its eligibility was
    never actually checked — reproduced directly via an unavailable player on a `FREE` slot still
    returning `VALID_ALTERNATIVE`. Fixed with a dedicated stage, run right after formation-slot
    classification: every protected assignment whose slot is in `freeFormationSlotIds` now runs
    through the same `validateProtectedAssignment()` with `targetRole: null` — unknown-participant,
    duplicate, and eligibility checks are identical to the exact-slot path; only positional
    suitability is skipped (there is no suitability question to ask of a manual-only slot), so the
    result resolves `MANUAL_OVERRIDE_AUTHORISED` once integrity/eligibility pass, never `VALID`.
    Exposed on the new `ProposalValidationOutcome.freeSlotProtectedAssignments` field, deliberately
    excluded from `requiredExactSlotCount`/`coveredSimultaneously`/`unresolvedSlotCount`/
    `slotResults` — a `FREE` slot was never part of exact coverage.
  - **`FREE`-slot `MANUAL_OVERRIDE_AUTHORISED` wording (PR #867 remediation, Round 6 — E08-R14)** —
    presentation-only: `E08FreeSlotAssignments` now reads a dedicated
    `FREE_SLOT_STATUS_EXPLANATION` map instead of the exact-slot `PROTECTED_STATUS_EXPLANATION` one
    for this status, since the `targetRole: null` path above never calls
    `classifyExactSuitability()` — there is no tier and no threshold for a `FREE` slot to be
    "below." The exact-slot renderer (`E08ExactSlotValidation`) is unaffected and keeps its
    original, still-accurate ADR-0129 wording for the same status at a real exact slot.
- **`ALTERNATIVE_TO` fulfillment check (PR #867 remediation, Round 5 — E08-R12)** — run once
  `slotResults` is fully built, after the per-slot matching loop and before the disposition is
  computed. Round 4's E08-R10 fix proved an `ALTERNATIVE_TO` target names a real, unprotected,
  unambiguous existing assignment — it never proved the requested substitution actually happened;
  both the proposer and the original target remain ordinary eligible candidates to
  `matchSlotsToCandidates()`, which is free to leave the original in place or place the proposer
  elsewhere entirely. Every surviving `ALTERNATIVE_TO` intention now has its target's real slot
  (from the existing-assignment graph, never invented from the proposer's own broad, unsided
  `roleIntention`) compared against that slot's actual `resolvedPlayerRef`; anything other than the
  proposer occupying it raises `ALTERNATIVE_TARGET_NOT_REPLACED` with one of several specific,
  honest reasons (proposer ineligible; target slot not an automatically resolvable exact slot —
  notably, a target assignment sitting on a `FREE` slot always falls into this case, since `FREE`
  slots are never auto-matched; proposer below the automatic-suitability threshold; the original
  incumbent retained; a different player occupying the slot; the proposer assigned elsewhere; or
  the slot simply unresolved).
- **L5 planning integrity** — `PLANNING_BOUNDARY_CLOSED` when `match.editable` is false. Goalkeeper
  coverage and squad-size integrity are not modelled as a separate parallel system — a required GK
  slot left unresolved already surfaces as the same `NO_ELIGIBLE_CANDIDATE_FOR_SLOT` blocking issue
  (consistent with `computeExactFormationCoverage()`'s own design, which this module mirrors for
  the same reason: one coverage authority, not two).
- **L6 disposition** — `UNVERIFIABLE` → `STALE` → `INVALID_ALTERNATIVE` (any blocking issue) →
  `INCOMPLETE_ALTERNATIVE` (any warning, no blocking issue) → `VALID_ALTERNATIVE`. The central
  invariant this contract now enforces end-to-end: `VALID_ALTERNATIVE` requires every assignment-
  graph and L1–L5 check above to have actually run and passed — none of them merely recorded for
  display — see `e08-validation.test.ts`'s "central invariant" and "assignment-graph invariants"
  describe blocks.

## Untrusted provider claims (section 12/13)

`claimedEligible`, `claimedExactSlotId`, `claimedReadyToApply`, and `claimedFormationCoverage` are
declared on `ProposedPlayerIntention` and **never read** anywhere in `e08-validation.ts` — grep
confirms the only references are the field declarations themselves and the fixture/test files that
set them to adversarial values. `e08-validation.test.ts`'s "ignores untrusted provider claims
entirely" test asserts identical output with and without them set.

## Original suggestion vs. resolved outcome (section 15)

Each `SlotValidationResult` carries `proposedPlayerRef` (the player the proposal named for a role,
when resolvable) separately from `resolvedPlayerRef` (what the matcher actually assigned). A
proposed player not assigned anywhere appears in `benchedProposedPlayerRefs` and renders as an
explicit, non-blocking disclosure ("eligible, but not automatically assigned") rather than being
silently dropped.

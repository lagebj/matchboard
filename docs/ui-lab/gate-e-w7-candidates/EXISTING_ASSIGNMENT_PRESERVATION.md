# Gate E W7 (E08) — Existing-assignment preservation

## Mechanism

`FixtureExistingAssignment.protected` marks an assignment the validator must never reassign.
Protected slots are:

1. Removed from the "open" required-slot set passed to `matchSlotsToCandidates()` — the matcher
   never even sees them as available.
2. Removed from the eligible candidate pool (`protectedPlayerRefs`) — a protected player can never
   be picked for a *different* open slot either.
3. Rendered in `SlotValidationResult` with `protectedAssignment: true`, their own
   `classifyExactSuitability()` tier, and (PR #867 remediation, E08-R1) a `protectedAssignmentStatus`
   — **never re-assigned, but genuinely validated**: `validateProtectedAssignment()` runs the exact
   same `matchEligibilityFor()` gate as a newly proposed player, checks for an unknown participant
   and for a duplicate protected assignment (one player protected into two slots), and applies
   ADR-0129's manual-override ladder to the suitability tier. Preservation (point 1/2 above) and
   validation are deliberately separate concerns — a protected assignment that fails validation is
   still never reassigned (it remains visible, unchanged, in the output), but it now also raises a
   blocking issue and prevents `VALID_ALTERNATIVE`. Before this fix, step 3 really was display-only
   and could not affect the disposition at all — an unavailable or duplicated protected player
   still resolved `VALID_ALTERNATIVE`. See `REVIEW_RECORD.md`'s "E08-R1" entry.

An `ALTERNATIVE_TO` intention naming a protected player's ref is rejected at L1
(`PROTECTED_ASSIGNMENT_VIOLATION`), before eligibility or suitability ever runs — a protected
assignment cannot be challenged by a better-looking alternative, by construction.

## Round 4 (PR #867, E08-R7/R8/R9/R10): the complete graph, not just the protected half

Preservation and validation were, until this round, only enforced for the *protected* half of
the existing-assignment graph. Four gaps followed directly from treating "protected" and
"unprotected" as two separate worlds instead of one graph with a shared uniqueness/referential-
integrity contract:

- **E08-R7** — a player already protected into one slot could re-enter the matching pool through
  an *unprotected* existing assignment of the same player (`protectedPlayerRefs` excluded them
  from the newly-proposed half of the pool, never the existing-assignment half). Fixed: every
  player appearing in more than one existing assignment where not all of them are protected now
  raises `DUPLICATE_EXISTING_PLAYER_ASSIGNMENT` and is excluded from the pool entirely.
- **E08-R8** — two *different* protected players claiming the same slot went undetected, because
  the per-slot result loop picked whichever one `protectedAssignments.find()` happened to return
  first. Fixed: every slot claimed by more than one existing assignment (any protected mix) now
  raises `DUPLICATE_EXISTING_SLOT_ASSIGNMENT`, and that slot is excluded from automatic matching.
- **E08-R9** — an unprotected existing assignment referencing an unknown participant was silently
  `continue`d past with no issue, and could still reach a `participantByRef.get(ref)!` non-null
  assertion downstream — a real runtime-exception risk. Fixed: `UNKNOWN_EXISTING_ASSIGNMENT_PLAYER`
  is now raised and the reference is excluded from the pool before it can reach the matcher.
- **E08-R10** — an `ALTERNATIVE_TO` target that named a real player with no existing assignment at
  all (or an ambiguous/self-referential one) was accepted as "just an ordinary alternative" the
  moment it wasn't *protected*. Fixed: every target is now resolved against the real
  existing-assignment graph (`ALTERNATIVE_TARGET_NOT_ASSIGNED`, `AMBIGUOUS_ALTERNATIVE_TARGET`,
  `SELF_REPLACEMENT`, `UNKNOWN_ALTERNATIVE_TARGET`).

See `REVIEW_RECORD.md`'s "Round 4" entry and `e08-validation.test.ts`'s `E08-R7`/`E08-R8`/`E08-R9`/
`E08-R10`/"assignment-graph invariants" describe blocks for the full account and regression tests.

## Round 5 (PR #867, E08-R11): protected assignments on `FREE` slots were never validated

A protected assignment can legitimately occupy a `FREE` slot (manual-only — no exact target role
exists for it), but the per-slot loop that runs `validateProtectedAssignment()` only ever iterates
`requiredSlots`, which excludes `FREE` by construction. The result: a protected assignment on a
`FREE` slot was **preserved correctly but never validated at all** — not for availability, not for
same-round conflict, not for League/Event eligibility, not for an unknown participant, not for
duplicate protected ownership. Fixed with a dedicated stage that runs every such assignment through
the exact same `validateProtectedAssignment()` authority with `targetRole: null` — one
integrity/eligibility implementation, not two — skipping only the positional-suitability
classification a manual-only slot has no use for. Results land on the new
`freeSlotProtectedAssignments` field, rendered by the new `E08FreeSlotAssignments` component. See
`REVIEW_RECORD.md`'s "Round 5" entry (E08-R11) for the full account, reproduction, and regression
tests.

## `GATE-E-W7-E08-EXISTING` scenario

`buildExistingSquadScenario(context)` builds a fuller plan than the base match: `GK`/`RB` protected
(as in every other scenario) plus `CB` protected to `P12` (Theodor Berg, a coach's manual decision)
and `CM` already auto-assigned to `P04` (unprotected — an ordinary decision the proposal may still
improve on). Left/right wing and striker remain genuinely open.

- **Addition proposal** — fills exactly the three open slots (`P06`/`P07`/`P08`). Resolves
  `VALID_ALTERNATIVE`; every protected and unprotected existing assignment is unchanged.
- **Rejected alternative proposal** — additionally proposes `P11` as an alternative to `P12`'s
  protected centre-back. Resolves `INVALID_ALTERNATIVE` with `PROTECTED_ASSIGNMENT_VIOLATION`; the
  centre-back slot still resolves to `P12` in the output (`e08-validation.test.ts` "rejects an
  alternative that targets a protected assignment, in both contexts" asserts this directly for
  both League and Event).

## No silent whole-squad regeneration

`validateSquadProposal()` only ever adds assignments for the specific open slots a proposal
addresses — there is no code path that clears or recomputes the full squad. The "before" state
(protected + unprotected existing assignments) and the "after" state (existing assignments plus
whatever the current proposal resolves) are both derivable from the same `outcome.slotResults`
array in one render pass; `E08ExistingView` shows a static "before" summary line alongside the
live, always-current "after" review rather than two duplicated full planning boards (section 10's
"avoid duplicating a complete planning board twice unless the visual comparison genuinely requires
it").

## `Selection` vs. `EventSquadPlayer` — not interchangeable

The League and Event variants of this scenario use the same shape (`FixtureExistingAssignment`)
only because this is a UI Lab fixture — they are explicitly documented in
`ELIGIBILITY_AUTHORITY_MATRIX.md` as standing in for two different real models (`Selection` for
League, `EventSquadPlayer` for Event). Nothing here persists to either.

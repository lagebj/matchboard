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

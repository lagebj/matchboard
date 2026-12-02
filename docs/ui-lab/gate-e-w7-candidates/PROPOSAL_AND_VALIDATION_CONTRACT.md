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
- **L1 structure** — every rejection pushes BOTH a `rejectedIntentions` entry AND a blocking issue
  (PR #867 remediation, E08-R2 — previously an unknown reference or missing field only recorded a
  `rejectedIntentions` entry, so a structurally invalid proposal could still reach
  `VALID_ALTERNATIVE` if its remaining intentions happened to cover every slot). Checked in order:
  missing required field (`MISSING_REQUIRED_FIELD`), unknown player reference
  (`UNKNOWN_PLAYER_REFERENCE`), duplicate reference (`DUPLICATE_PROPOSED_PLAYER`), an invalid
  `requestedAction` value (`INVALID_REQUESTED_ACTION`), an unsupported role intention per the real
  `isSourceRole()` from `@/domain/positions/roles` (`UNSUPPORTED_ROLE_INTENTION` — never a
  reinvented taxonomy; `"W"` remains valid), and for `ALTERNATIVE_TO`: a missing
  `alternativeToPlayerRef` (`MISSING_ALTERNATIVE_REFERENCE`, also new — previously treated as "just
  an ordinary alternative") or one naming a protected assignment (`PROTECTED_ASSIGNMENT_VIOLATION`).
  Missing evidence/rationale remains a warning, never blocking.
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
  (blocking) — never silently left out of the disposition.
  - **Protected-assignment validation (E08-R1)** — `validateProtectedAssignment()` separates
    preservation (never automatically reassigned — unchanged) from validation (still eligible,
    non-duplicate, positionally defensible — new). Checks, in order: unknown participant
    (`UNKNOWN_PROTECTED_PLAYER`, status `UNVERIFIABLE`), duplicate protected assignment — one
    player protected into two exact slots (`DUPLICATE_PROTECTED_ASSIGNMENT`, status `INVALID`),
    the same `matchEligibilityFor()` gate as L2 (`PROTECTED_ASSIGNMENT_INELIGIBLE`, status
    `INVALID`), then positional suitability against ADR-0129's manual-override ladder:
    `NATURAL`/`STRONG`/`PLAUSIBLE` → status `VALID`; `DEVELOPMENTAL` → status
    `MANUAL_OVERRIDE_AUTHORISED` (a legitimate manual placement, no confirmation required, never
    blocking); `UNSUPPORTED` → `MANUAL_OVERRIDE_AUTHORISED` only with the fixture's own explicit
    `FixtureExistingAssignment.positionalOverrideConfirmed: true` (never invented), otherwise
    `PROTECTED_ASSIGNMENT_UNSUPPORTED_POSITION` and status `INVALID`. Before this fix, a protected
    assignment's classification was computed for display only and could never affect
    `blockingIssues`/`disposition` at all.
- **L5 planning integrity** — `PLANNING_BOUNDARY_CLOSED` when `match.editable` is false. Goalkeeper
  coverage and squad-size integrity are not modelled as a separate parallel system — a required GK
  slot left unresolved already surfaces as the same `NO_ELIGIBLE_CANDIDATE_FOR_SLOT` blocking issue
  (consistent with `computeExactFormationCoverage()`'s own design, which this module mirrors for
  the same reason: one coverage authority, not two).
- **L6 disposition** — `UNVERIFIABLE` → `STALE` → `INVALID_ALTERNATIVE` (any blocking issue) →
  `INCOMPLETE_ALTERNATIVE` (any warning, no blocking issue) → `VALID_ALTERNATIVE`. The central
  invariant this contract now enforces end-to-end: `VALID_ALTERNATIVE` requires every L1–L5 check
  above to have actually run and passed — none of them merely recorded for display — see
  `e08-validation.test.ts`'s "central invariant" describe block.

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

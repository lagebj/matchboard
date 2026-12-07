# ADR-0163: Selection and MatchLineup remain distinct models, bound by an enforced consistency contract

## Status

Accepted

## Date

2026-12-08

## Context

ARR-0051 (`Identified`) found that `Selection` (Round Board's squad-planning model) and
`MatchLineup`/`MatchLineupAssignment` (the Tactics/Formation editor's model) are two independently
writable representations of "who's playing," with a confirmed production bug: the AI Advisor can
go blind to lineup edits because it reads one model while the other changed. Gate F's Decision
Register (`DR-1`, `docs/architecture/experience-convergence/DECISION_REGISTER.md`) identified this
as the single highest-leverage open decision in the Experience Convergence programme — it directly
blocked adoption units `AU-A6a`/`AU-A6b` (lineup editing and concurrency), `AU-A9`/`AU-E8`
(structured squad proposals), and `AU-B5` (match lifecycle, lineup-touching parts).

The product owner resolved this on 2026-12-08 as part of the Gate F PR #881 remediation: keep both
models, with distinct ownership, bound by an explicit, enforced consistency contract — not a
merge, and not a third representation.

## Decision

### 1. Ownership stays split

- **`Selection` owns:** League squad participation and selection, selection role, eligibility and
  movement-related selection state, and planning/finalization state associated with squad
  membership.
- **`MatchLineup` owns:** tactical formation, exact formation slots, on-pitch assignments, and the
  tactical placement of selected participants.

No third squad/lineup representation may be introduced. Existing Event, helper, and guest
authorities (`src/lib/events/event-match-eligibility.ts`, match-day helper eligibility per
ADR-0077) remain the source of truth for their own domains and are consulted by the consistency
contract below, not reimplemented by it.

### 2. Consistency contract

A `MatchLineupAssignment` may only reference a participant who is, at the time of the mutation,
selected and eligible for that match per the applicable existing authority (League `Selection` +
`getTargetTeamEligibility()`/`canMoveForRole()`; Event `assertEligibleEventMatchPlayer()`; match-day
helper/guest eligibility where applicable). A lineup mutation that would place an unselected or
ineligible participant into a slot must be rejected at the lineup-mutation boundary — it must never
silently succeed and never silently grant selection/eligibility the participant does not already
have via their own authority. This is the specific defect this ADR exists to close: a lineup edit
is a *placement* decision over an already-eligible pool, never a side-channel way to add a player
to that pool.

### 3. Implementation is explicitly out of scope for this ADR

This ADR records the ownership and consistency boundary. It does not itself change schema, add a
foreign-key constraint, or implement the enforcement check — that is Gate G implementation work,
which must define, at minimum:

- the exact mutations that must enforce the relationship (every write path that creates or edits a
  `MatchLineupAssignment`, and any `Selection` mutation that would retroactively invalidate an
  existing lineup assignment);
- an existing-data reconciliation pass, since lineup assignments created before this contract
  existed may not satisfy it retroactively;
- the transaction boundary the check runs inside (the enforcement read-then-write must not race a
  concurrent `Selection` change — this is why `DR-3`/ADR-0165's concurrency work is sequenced after
  this decision, not before);
- the behavior when an assignment becomes invalid after the fact (a player is later deselected or
  becomes ineligible while still placed in a lineup slot) — surfaced as a visible, actionable
  inconsistency, never silently dropped or silently left in place.

## Consequences

### Positive

- Preserves two independently useful workflows (squad planning vs. tactical placement) without
  forcing a lossy merge or a disruptive full-model migration.
- Closes the specific, already-confirmed production defect class (stale lineup reads) by requiring
  every lineup mutation to check current selection/eligibility, not by hoping readers stay in sync.
- Unblocks `AU-A6a`/`AU-A6b`, `AU-B5`, and — once `ADR-0165`/`ADR-0166` also land — `AU-A9`/`AU-E8`.

### Negative

- Every existing lineup-mutation call site must be audited and updated to enforce the contract;
  this is real, non-trivial engineering work, not a documentation change alone.
- Existing-data reconciliation may surface lineup assignments that predate the contract and do not
  satisfy it — these must be handled explicitly (flagged, corrected, or accepted with a recorded
  reason), not ignored.

### Risks and mitigations

- **Enforcement added at the wrong layer** (e.g. only in one UI path, not the shared action) would
  recreate exactly the residue this ADR closes. Mitigated by requiring the check at the
  lineup-mutation boundary (the shared server action), not per caller.
- **Race between a `Selection` change and a `MatchLineup` write** could pass the check and still
  land inconsistent data. Mitigated by sequencing concurrency protection (`ADR-0165`) to cover this
  boundary once implementation begins.

## Related records

- **Supersedes:** none.
- **Updates disposition of:** ARR-0051 (Selection and MatchLineup are unsynced competing lineup
  models) — disposition recorded as `DECISION_RECORDED` by this ADR; `IMPLEMENTATION_PENDING` until
  the consistency-contract enforcement described in §3 actually ships; `RESOLVED` only once that
  enforcement is live and existing-data reconciliation is complete. ARR-0051's original
  investigation history is preserved unchanged.
- **Related ADRs:** ADR-0165 (optimistic concurrency on the planning aggregates this ADR names
  canonical), ADR-0166 (structured proposal contract, which mutates lineup/selection state through
  this same boundary).
- **Source:** Gate F Decision Register `DR-1` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-08 in PR #881.

## Implementation evidence

None yet. This ADR precedes its own implementation; Gate G will update this section once the
consistency-contract enforcement lands.

## Superseded by

None.

## History

### 2026-12-08

Record created from the Gate F PR #881 remediation, resolving `DR-1` (ARR-0051) per the product
owner's explicit decision. No implementation performed as part of this record.

# ADR-0169: Shared Test-slot ownership must not be silently preempted

## Status

Accepted

## Date

2026-12-07

## Context

ARR-0057 (`Open`) found that routine baseline redeployments to the shared Test slot can silently
evict an active, valid Visual Authority Test-slot owner, tracked via issue #871 ("baseline-
redeploy/Visual Authority preemption policy decision needed") plus three unfixed residue issues
from the same pipeline: #872 (an incomplete/transitioning previous owner can be overwritten),
#873 (a newer failed attempt can overwrite an earlier valid status comment), and #874 (a stale
"Accepted on Test" comment can survive a later partial failure). Gate F's Decision Register
(`DR-7`) named this a required owner decision, explicitly deferred by ARR-0057 itself.

The product owner resolved this on 2026-12-07: active ownership must not be silently preempted.

## Decision

- **Routine baseline redeployments must not silently evict an active, valid Test-slot owner.** A
  baseline redeploy that would otherwise preempt a currently valid, accepted Test-slot occupant
  must not proceed without an explicit, visible ownership transition.
- **Ownership transitions must be explicit and auditable** — whoever (or whatever automated
  process) takes over the Test slot from a prior valid owner must do so through a recorded,
  inspectable transition, not an implicit side effect of a later deploy.
- **Emergency restoration is permitted only through a defined override and recovery contract.**
  This ADR does not itself define that override's exact mechanics (that is Gate G implementation
  work against this decision), but requires that any emergency path be a deliberate, named
  override — never the default behavior of an ordinary redeploy.
- **Acceptance status must represent the actual deployment and owner currently controlling the
  alias.** A status comment that no longer matches the real current occupant is itself a defect
  this decision requires fixing, not an acceptable side effect of the pipeline's normal operation.
- **Specific required behaviors**, directly addressing the four linked issues:
  - No stale "Accepted on Test" comment surviving a later partial failure (#874).
  - No invalid lease transition (#871's core question — resolved here as: a transition must be
    explicit, per the bullet above).
  - No silent baseline replacement of an active, accepted PR's Test-slot occupancy (#871, #872).
  - No failed attempt overwriting a newer, still-valid status comment (#873).
  - Recovery (the emergency override) remains available and auditable, never removed entirely in
    service of tightening ownership rules.

## What this ADR does not do

This ADR records the ownership and auditability policy. It does not itself modify the deployment
workflows, the Test-slot lease mechanism, or the status-comment logic — Gate F's own scope
explicitly excludes deployment-workflow changes. Gate G implementation must design the concrete
lease-transition and override mechanics against this decision.

## Consequences

### Positive

- Gives ARR-0057 and issues #871–#874 a settled policy direction to implement against, closing
  the "tracked for project-owner decision" status those records previously carried.
- Protects an in-progress Visual Authority review from being silently lost to an unrelated
  routine deploy — directly improving the reliability of the review process ADR-0159 depends on.

### Negative

- Requires real engineering work in the test-acceptance pipeline (lease/ownership tracking,
  comment reconciliation) that this ADR does not perform.

### Risks and mitigations

- **The override path becomes the de facto normal path** if it is easier to use than the explicit
  transition flow. Mitigated by this ADR's explicit framing of the override as exceptional
  ("emergency restoration"), not a routine alternative.

## Related records

- **Supersedes:** none.
- **Updates disposition of:** ARR-0057 (baseline-redeploy bypasses acceptance ownership contract)
  — disposition recorded as `DECISION_RECORDED` by this ADR; `IMPLEMENTATION_PENDING` until the
  lease-transition and override mechanics ship; `RESOLVED` once issues #871–#874 are each closed
  against this policy. ARR-0057's original investigation history is preserved unchanged.
- **Related ADRs:** ADR-0159 (Visual Authority Gate), ADR-0161 (on-demand capture) — this decision
  governs the shared infrastructure both depend on, without changing either's own approval-ledger
  semantics.
- **Source:** Gate F Decision Register `DR-7` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-07 in PR #881.

## Implementation evidence

None yet. No deployment workflow changes were made as part of this ADR.

## Superseded by

None.

## History

### 2026-12-07

Record created from the Gate F PR #881 remediation, resolving `DR-7` (ARR-0057) per the product
owner's explicit decision. No implementation performed as part of this record.

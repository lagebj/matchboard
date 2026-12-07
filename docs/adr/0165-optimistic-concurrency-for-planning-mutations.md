# ADR-0165: Optimistic concurrency protection for planning mutations

## Status

Accepted

## Date

2026-12-07

## Context

`prisma/schema.prisma` confirms neither `Selection` nor `MatchLineupAssignment` carries a
revision, version, or fingerprint field today. Every "apply this change" surface that touches
lineup or selection state (A07's conflict state, the structured-proposal work in `ADR-0166`, and
`AU-B5`'s lineup-touching parts) can therefore only *illustrate* a concurrency conflict, never
detect one — two coaches editing the same match concurrently silently last-write-wins. Gate F's
Decision Register (`DR-3`) named this a required decision, deliberately sequenced after `DR-1`
(ADR-0163) so the revision field lands on whichever model that decision treats as the relevant
planning aggregate, not built speculatively on the wrong table first.

The product owner resolved this on 2026-12-07: detect and reject stale planning mutations using
explicit revision/version semantics.

## Decision

- Planning mutations covered by `ADR-0163`'s consistency contract (`Selection` and
  `MatchLineup`/`MatchLineupAssignment` writes) must detect when the aggregate they are mutating
  has changed since the mutation's input was read, and reject the mutation when it has.
- A coach's change must never silently overwrite another coach's more recent change to the same
  planning aggregate.
- On a detected conflict, the mutation must fail with a meaningful conflict state the client can
  act on — not a generic error, and not a silent partial success.
- The coach must be able to refresh to the current state and reconcile their intended change
  against it, rather than being left in an unrecoverable error state.
- Concurrent updates must never leave `Selection` and `MatchLineup` in a state that violates
  `ADR-0163`'s consistency contract — concurrency protection and the consistency contract are
  enforced together, not as two independent checks that can individually pass while jointly
  producing an inconsistent result.
- Use explicit revision/version semantics at the appropriate authoritative boundary (the aggregate
  `ADR-0163` names canonical for each concern) — this ADR does not require every table in the
  schema to carry its own revision column, only the planning aggregates this contract actually
  governs.

## What this ADR does not do

This ADR specifies the required transaction and conflict semantics. It does not itself add a
schema column, write the comparison logic, or wire a client-facing conflict UI — that is Gate G
implementation work, sequenced after `ADR-0163`'s consistency-contract enforcement lands, since
the concurrency check and the consistency check share the same mutation boundary and should be
designed together rather than retrofitted onto each other.

## Consequences

### Positive

- Closes the "illustrative only" gap every structured-proposal and lineup-conflict design in Gates
  A and E disclosed — a real implementation can actually detect a stale write, not merely render a
  mock conflict state.
- Scoped to the planning aggregates `ADR-0163` already named, avoiding a speculative
  schema-wide revisioning effort.

### Negative

- Adds real schema and mutation-path work before any structured-proposal or lineup-conflict
  adoption unit (`AU-A6b`, `AU-A9`, `AU-E8`) can proceed past validation-only UI.
- Requires coordinating with `ADR-0163`'s consistency-contract enforcement at the same mutation
  boundary, rather than being implementable in isolation.

### Risks and mitigations

- **Revision field added to the wrong model** before `ADR-0163`'s ownership question was settled.
  Mitigated by this ADR being explicitly sequenced after `ADR-0163`.
- **Conflict detection implemented without a usable client reconciliation path**, leaving coaches
  stuck on a hard error. Mitigated by this ADR's explicit requirement that a coach be able to
  refresh and reconcile, not just be told a conflict occurred.

## Related records

- **Supersedes:** none.
- **Depends on:** ADR-0163 (names the canonical aggregate this ADR's revision field applies to).
- **Related ADRs:** ADR-0166 (structured proposal contract) requires this decision's concurrency
  protection before a real "Apply" action can be built.
- **Source:** Gate F Decision Register `DR-3` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-07 in PR #881.

## Implementation evidence

None yet. No schema or mutation-path changes were made as part of this ADR.

## Superseded by

None.

## History

### 2026-12-07

Record created from the Gate F PR #881 remediation, resolving `DR-3` per the product owner's
explicit decision. No implementation performed as part of this record.

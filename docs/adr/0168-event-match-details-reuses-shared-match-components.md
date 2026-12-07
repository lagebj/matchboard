# ADR-0168: Event matches receive a dedicated match-level experience, built on shared match components

## Status

Accepted

## Date

2026-12-07

## Context

League has a dedicated Match Details route (navigation/identity, preparation, lineup, execution,
completed presentation, post-match reporting); Event does not. ARR-0034 (`Resolved`, 2026-08-28)
already unified the *post-match report* UI across League and Event into one shell and view-model —
but that is narrower than a full Match Details route. Issue #696 (OPEN) names the resulting gap at
the Match Insights domain layer. Gate F's Decision Register (`DR-6`) and the Gate E reconciliation
pass's `AU-B3b`/`AU-E2a` both found the same underlying gap: no dedicated Event Match Details
route or per-match navigation exists in production at all.

The product owner resolved this on 2026-12-07: Event matches should receive a dedicated
match-level experience, with appropriate League parity, reusing existing shared components —
not an independent Event-specific reimplementation.

## Decision

- **Event matches get a dedicated match-level experience** — navigation/identity, preparation and
  lineup, match execution, completed-match presentation, and post-match reporting — with
  appropriate parity to League's existing Match Details experience.
- **Reuse existing shared Match Details components, lifecycle services, and canonical match
  behavior.** Do not create an independent Event-specific implementation of behavior already owned
  by shared match services (match lifecycle derivation, match presentation, the post-match report
  shell ARR-0034 already unified).
- **The competition structures remain different** — Event retains its own squad-generation,
  eligibility, and planning model (`generateEventSquads()`, `assertEligibleEventMatchPlayer()`,
  etc.) — but the fundamental match-level workflow (what a coach sees and does for one specific
  match, before/during/after) should be consistent between League and Event.
- **This decision must specify, at implementation time:**
  - Event match-level navigation and identity (how a coach reaches one specific Event match).
  - Preparation and lineup for that match.
  - Match execution (live reporting) for that match.
  - Completed-match presentation.
  - Post-match reporting (already unified by ARR-0034 — reused, not rebuilt).
  - Which behaviors are genuinely Event-specific (eligibility, squad authority) versus shared.
- **Do not force League-only concepts onto Event matches.** Where Event's competition model
  genuinely differs (e.g. squad generation is tactic-aware rather than top-N-by-rating per ADR-0008,
  or Event eligibility is DB-backed per `assertEligibleEventMatchPlayer()`), the shared route must
  accommodate that difference rather than requiring Event to behave like League.

## What this ADR does not do

This ADR decides that the route should exist and how it should be built (reuse, not reimplement).
It does not itself build the route, define its exact URL structure, or specify every shared-vs-
Event-specific behavior in full — that is Gate G implementation work. `AU-B3b` and `AU-E2a` (which
named the same gap from two different Gate F reconciliation passes) are resolved by one
implementation, not two, consistent with this ADR.

## Consequences

### Positive

- Closes issue #696's underlying gap and resolves `AU-B3b`/`AU-E2a` as one Gate G slice instead of
  two independent efforts that could otherwise diverge.
- Reuses already-correct shared match services rather than duplicating lifecycle/presentation
  logic for Event specifically — consistent with ARR-0034's existing precedent.

### Negative

- Real implementation work remains: Event-specific before/live state handling that Event does not
  currently need anywhere else in the product.
- Requires an explicit audit of which existing shared components can mount with Event's data shape
  as-is versus which need an Event-aware prop/adapter.

### Risks and mitigations

- **Event-specific logic creeps into the shared components** instead of staying at the adapter
  boundary. Mitigated by this ADR's explicit "reuse, don't reimplement" instruction and by the
  existing `architectural-residue-records` centralisation principle (one owning implementation,
  adapters for transport/context differences).

## Related records

- **Supersedes:** none.
- **Related records:** ARR-0034 (post-match UI unification, `Resolved`) — its shell/view-model is
  reused by this decision's post-match reporting requirement. Issue #696 — the production gap this
  ADR resolves at the decision level; the issue is closed once Gate G implementation ships, not by
  this ADR alone.
- **Source:** Gate F Decision Register `DR-6` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-07 in PR #881.

## Implementation evidence

None yet. No Event Match Details route exists as of this ADR.

## Superseded by

None.

## History

### 2026-12-07

Record created from the Gate F PR #881 remediation, resolving `DR-6` per the product owner's
explicit decision.

# ADR-0166: The planning domain owns the structured squad/lineup proposal contract

## Status

Accepted

## Date

2026-12-07

## Context

Gate A's A10 (structured lineup proposal review) and Gate E's E08 (structured squad proposal and
exact-slot validation) both demonstrate the same underlying capability: an Assistant Coach
proposal that names concrete squad/lineup changes, validated against real eligibility and
positional-suitability rules before a coach can apply it. Neither has any production counterpart
today — `src/lib/ai/contracts.ts`'s `advisorResponseSchema` has no structured-proposal shape, and
E08's own validation pipeline (`docs/ui-lab/gate-e-w7-candidates/`) is explicitly
`SIMULATED_ONLY`, never calling a real provider or mutation path.

Gate F's Decision Register (`DR-4`) identified the open question as schema ownership: should a
structured proposal be an extension of the existing Advisor response contract, a new AI-output
schema, or owned by the planning domain itself? It also flagged that A10 and E08 must not become
two separate implementations of the same capability.

The product owner resolved this on 2026-12-07: the planning domain owns the validated proposal
contract. AI providers produce untrusted inputs to it; they do not own eligibility, positional
suitability, selection rules, or mutation authority.

## Decision

- **One canonical structured planning-proposal contract**, owned by the planning domain (the
  domain that owns `Selection`/`MatchLineup` per `ADR-0163` and `src/domain/positions/`'s existing
  suitability/matching authority) — not by the Assistant Coach/Advisor AI-output layer.
- **AI adapters produce inputs to that contract.** An Assistant Coach provider call may populate a
  proposal's player/role intentions, but the provider's own claims about eligibility, exact-slot
  compatibility, or readiness are never trusted as authoritative — this mirrors the exact pattern
  E08's UI Lab validation pipeline already proved out (`claimedEligible`, `claimedExactSlotId`,
  `claimedReadyToApply`, `claimedFormationCoverage` are declared but never read).
  Deterministic, planning-domain validation owns acceptance or rejection of every proposal,
  regardless of which adapter produced its input.
- **Existing canonical eligibility and position functions remain authoritative** and are called
  directly, never reimplemented: `classifyExactSuitability()`, `deriveExactTargetRole()`,
  `matchSlotsToCandidates()`, `computeExactFormationCoverage()` (`src/domain/positions/`);
  `getTargetTeamEligibility()`/`canMoveForRole()` (League, `src/lib/selection/`); and a **real
  call** to `assertEligibleEventMatchPlayer()` for Event (never a reproduction of its rule, unlike
  the necessarily fixture-local UI Lab version, since that function is DB-backed).
- **Validation runs again, server-side, immediately before mutation.** Client-computed or
  provider-computed validation is never trusted as the basis for applying a change.
- **Staleness and concurrency are enforced** per `ADR-0165`, at the same mutation boundary.
- **Missing evidence and uncertainty remain visible** to the coach reviewing a proposal — a
  proposal must never present incomplete validation as a confident recommendation.
- **A10 and E08 are the same production capability.** They must ship as one implementation, not
  two. E08's validated pipeline shape — the L1–L6 validation ladder, the assignment-graph
  integrity stage run before per-slot validation, and the disposition ladder
  (`UNVERIFIABLE → STALE → INVALID_ALTERNATIVE → INCOMPLETE_ALTERNATIVE → VALID_ALTERNATIVE`) — is
  the validated reference shape for this implementation and must be reused, not redesigned from
  scratch, including its exact-slot validation and simultaneous formation-coverage invariants.

## What this ADR does not do

This ADR decides ownership and the validation contract's shape and authority. It does not itself
define the exact persisted schema for a structured proposal, build the provider adapter, or wire a
real "Apply" action — that is Gate G implementation work, which must happen after `ADR-0163`
(consistency contract) and `ADR-0165` (concurrency) are available for the "Apply" mutation to build
on.

## Consequences

### Positive

- Prevents two divergent implementations of the same capability (A10, E08) from ever being built
  separately.
- Keeps AI output firmly advisory — the planning domain's existing, already-correct eligibility
  and suitability authorities remain the only source of truth for whether a proposed change is
  actually valid, consistent with the programme-wide principle that AI-generated suggestions are
  never treated as authoritative facts.
- Gives Gate G a proven validation shape to implement against (E08's pipeline) instead of
  designing one from scratch.

### Negative

- Blocked until `ADR-0163` and `ADR-0165` land, since a real "Apply" action needs both a named
  canonical model and concurrency protection to mutate safely.
- Requires auditing `Event`'s DB-backed eligibility function into a server-side validation path
  that a fixture-local UI Lab reproduction did not have to solve.

### Risks and mitigations

- **A10 or E08 drifts into two separate implementations** if Gate G scopes them as unrelated work
  items. Mitigated by this ADR's explicit, named requirement that they ship as one capability.
- **Provider-claimed fields leak into trusted validation logic** over time as the implementation
  evolves. Mitigated by this ADR's explicit citation of E08's "never read" pattern as the required
  precedent.

## Related records

- **Supersedes:** none.
- **Depends on:** ADR-0163 (planning-aggregate ownership), ADR-0165 (concurrency protection).
- **Related ADRs:** ADR-0152/ADR-0155 (existing Advisor/Assistant Coach contracts) remain the
  AI-output layer's own authority for non-structured insight; this ADR does not change them, it
  draws the boundary between that layer and the planning domain for structured proposals
  specifically.
- **Source:** Gate F Decision Register `DR-4` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-07 in PR #881. Reference
  implementation shape: `docs/ui-lab/gate-e-w7-candidates/` (E08).

## Implementation evidence

None yet. No production schema, adapter, or mutation path exists as of this ADR.

## Superseded by

None.

## History

### 2026-12-07

Record created from the Gate F PR #881 remediation, resolving `DR-4` per the product owner's
explicit decision. No implementation performed as part of this record.

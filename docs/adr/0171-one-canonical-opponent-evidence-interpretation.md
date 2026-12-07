# ADR-0171: One canonical opponent-evidence interpretation, multiple contextual presentations

## Status

Accepted

## Date

2026-12-08

## Context

ARR-0055 (`Identified`, 2026-12-01) found that Opponent Detail's real production page renders a
tactical-tendency system (`OpponentTacticalTendencySection`) that is unreconciled with the
"Recurring tactical evidence" presentation Gate E's `AU-E4` (Opponent Detail ↔ Match Preparation)
compact memory widget reuses — two systems presenting related opponent-tactical evidence
differently in the same product, with no stated relationship between them. Gate F's Decision
Register (`DR-10`) named this a required decision blocking `AU-E4`.

The product owner resolved this on 2026-12-08: one canonical evidence interpretation, with
multiple contextual presentations — not two competing interpretations with separate authority.

## Decision

- **Opponent Detail and Match Preparation must derive from the same underlying opponent-evidence
  interpretation.** There is one authoritative computation of what the evidence means; the two
  surfaces present views of it, not independent re-derivations.
- **Opponent Detail may expose comprehensive evidence** — the fuller tactical-tendency picture
  appropriate to a dedicated review surface.
- **Match Preparation may expose a concise, decision-relevant summary** — appropriate to a surface
  whose job is helping a coach prepare for an imminent match, not exhaustive review.
- **These are different presentations of the same evidence, not competing interpretations.** A
  fact that would be contradicting evidence under `ADR-0170` on the same underlying computation
  must be flagged the same way regardless of which surface renders it; the two surfaces must never
  reach different conclusions about the same evidence because they used different computations.
- **This ADR resolves the direction documented in ARR-0055.** The existing `OpponentTacticalTendencySection`
  and the "Recurring tactical evidence" presentation must be reconciled onto one shared
  interpretation; the decision does not mandate which presentation component survives, only that
  they stop being two independent interpretations.
- **Gate F does not implement this reconciliation.** This ADR records the destination; the actual
  code reconciliation is Gate G implementation work, which `AU-E4`'s own contract names as a
  prerequisite before its panel composition can ship.

## Consequences

### Positive

- Gives ARR-0055 a settled direction and unblocks `AU-E4`'s path to a decided (if not yet
  implemented) state.
- Prevents a coach from seeing two different "truths" about the same opponent depending on which
  page they're viewing — directly addressing the actual user-facing risk the two-system split
  created.

### Negative

- Requires auditing both presentation systems' underlying computations to determine which (if
  either) is already correct, and reconciling them — real engineering work this ADR does not
  perform.

### Risks and mitigations

- **Reconciliation picks the less-correct computation** as the shared interpretation out of
  convenience. Mitigated by requiring the Gate G implementation to verify correctness of the
  surviving computation against real match/opponent data, not just pick one arbitrarily.

## Related records

- **Supersedes:** none.
- **Updates disposition of:** ARR-0055 (opponent tactical evidence has two unreconciled
  presentation systems) — disposition recorded as `DECISION_RECORDED` by this ADR; remains
  `IMPLEMENTATION_PENDING` until the two systems are actually reconciled onto one interpretation;
  `RESOLVED` once that reconciliation ships and is verified. ARR-0055's original investigation
  history is preserved unchanged.
- **Related ADRs:** ADR-0170 (general conflicting-evidence principle, applied here to opponent
  tactical evidence specifically); ADR-0172 (opponent score authority — the sibling decision for
  opponent *score*, as distinct from opponent *tactical* evidence).
- **Source:** Gate F Decision Register `DR-10` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-08 in PR #881.

## Implementation evidence

None yet. `OpponentTacticalTendencySection` and the compact-memory "Recurring tactical evidence"
presentation remain unreconciled as of this ADR.

## Superseded by

None.

## History

### 2026-12-08

Record created from the Gate F PR #881 remediation, resolving `DR-10` (ARR-0055) per the product
owner's explicit decision. No implementation performed as part of this record.

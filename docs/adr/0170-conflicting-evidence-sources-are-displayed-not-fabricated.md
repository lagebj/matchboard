# ADR-0170: Conflicting evidence sources are preserved and displayed, never fabricated into consensus

## Status

Accepted

## Date

2026-12-08

## Context

Gate A's A04-S4 scenario ("CONFLICT") demonstrated two evidence sources disagreeing about the same
fact, with no existing ADR or ARR defining how production should present that disagreement. Gate
F's Decision Register (`DR-9`) flagged this as a genuinely new question, blocking only that one
sub-scenario of `AU-A3`. It is also the general principle `ADR-0171` and `ADR-0172` apply to their
own, more specific evidence-authority questions (opponent tactical evidence and opponent score).

The product owner resolved this on 2026-12-08: where canonical precedence already exists, apply
it; where it does not, preserve the contradiction and make it visible — never fabricate a
consensus value.

## Decision

- **Where canonical precedence already exists** for a given fact (an established domain rule names
  one source authoritative), apply that precedence as normal — this ADR does not change any
  already-decided precedence rule.
- **Where two independent sources disagree and no canonical precedence exists**, the presentation
  must show the contradiction itself, with source provenance for each conflicting value, and an
  explicit unresolved status. It must never silently select one source over the other, and never
  silently prefer the most recent or most favorable value, unless an established domain rule
  (not an ad hoc runtime heuristic) makes it authoritative.
- **No fabricated consensus.** A conflict must never be collapsed into a single, averaged, or
  "best guess" value presented as if it were agreed.
- **Required distinction, to be used consistently wherever evidence is presented:**
  - **An authoritative fact** — a value with established canonical precedence.
  - **Supporting evidence** — a value consistent with and reinforcing the authoritative fact or
    current best understanding.
  - **Contradicting evidence** — a value that disagrees with another source, with no precedence
    rule to resolve it.
  - **Unresolved source conflict** — the state this ADR requires production to render honestly
    when contradicting evidence exists and no precedence rule applies.

## Consequences

### Positive

- Unblocks `AU-A3`'s A04-S4 sub-case with a clear, general rule rather than a one-off special
  case.
- Establishes a reusable vocabulary (authoritative fact / supporting / contradicting / unresolved
  conflict) that `ADR-0171` and `ADR-0172` apply to their own specific evidence domains, keeping
  the underlying principle consistent across the product rather than redecided per surface.
- Directly reinforces the programme-wide principle that AI-generated and otherwise-uncertain
  content is never presented as settled fact — this ADR extends that principle to deterministic
  code paths that disagree with each other, which is arguably a more surprising failure mode than
  an AI hedge.

### Negative

- Requires presentation work wherever a genuine conflict can occur — a plain "pick one" UI is no
  longer an acceptable default once a conflict is detected.

### Risks and mitigations

- **A future surface quietly picks "whichever loaded first" or similar** instead of implementing
  the required unresolved-conflict state. Mitigated by this ADR being the citable rule for review.

## Related records

- **Supersedes:** none.
- **Related ADRs:** ADR-0171 (opponent tactical evidence), ADR-0172 (opponent score authority) —
  both apply this ADR's general principle to their specific domains, with their own, more precise
  precedence rules where one exists.
- **Source:** Gate F Decision Register `DR-9` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-08 in PR #881.

## Implementation evidence

None yet. `AU-A3`'s A04-S4 sub-case remains unimplemented pending Gate G work against this
decision.

## Superseded by

None.

## History

### 2026-12-08

Record created from the Gate F PR #881 remediation, resolving `DR-9` per the product owner's
explicit decision.

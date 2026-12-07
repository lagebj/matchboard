# ADR-0172: Canonical Matchboard match results take precedence for opponent score authority

## Status

Accepted

## Date

2026-12-07

## Context

ARR-0056 (`Identified`, 2026-12-01) found that `OpponentSportingEvidence` and `PostMatchReport`
are two independent, unreconciled sources for the same opponent-score fact. Issue #859 (OPEN) is a
direct, confirmed symptom: `buildOpponentContext()`'s `?? 0` fallback can fabricate a 0-0 draw for
an encounter with no recorded sporting evidence, and its query admits future or cancelled
fixtures as if they were completed historical results. Gate F's Decision Register (`DR-11`) named
this a required decision blocking `AU-E4` and issue #859's real fix.

The product owner resolved this on 2026-12-07: canonical Matchboard match results take precedence
for matches recorded by Matchboard.

## Decision

- **Use the finalized canonical match/post-match result when available and valid** as the
  authoritative opponent-score source for any match Matchboard itself recorded.
- **`OpponentSportingEvidence` is a fallback, not a co-equal source,** for matches Matchboard did
  not itself record — it may represent externally sourced historical results or explicitly
  supported fallback information, used only when no valid canonical result exists.
- **Never synthesize a 0-0 draw from missing values.** A missing score must render as missing
  (per `ADR-0170`'s "unresolved" framing where applicable), never defaulted to zero.
- **Never treat an unknown result as a completed draw**, or any other fabricated outcome.
- **Exclude future and cancelled fixtures from completed historical result claims.** A fixture
  that has not been played, or was cancelled, must never appear as a prior encounter with a result.
- **This ADR's implementation must define, at minimum:** source precedence (canonical result
  first, `OpponentSportingEvidence` fallback second, explicit "no result known" otherwise),
  completeness conditions (what makes a canonical result "valid" for this purpose — e.g. finalized/
  locked, not merely drafted), missing-data behavior (render as missing, never defaulted), and
  provenance (which source produced the displayed value, consistent with `ADR-0170`'s
  authoritative-fact/supporting/contradicting/unresolved vocabulary).

## What this ADR does not do

This ADR resolves the architectural direction ARR-0056 required. It does not itself change
`buildOpponentContext()`, fix issue #859, or implement the precedence logic — that is Gate G
implementation work. `AU-E4`'s own contract names issue #859 and this decision as prerequisites
for its panel composition.

## Consequences

### Positive

- Gives ARR-0056 and issue #859 a settled precedence rule to implement against.
- Directly eliminates the specific, already-confirmed defect class (fabricated 0-0 draws,
  future/cancelled fixtures presented as completed results) once implemented.

### Negative

- Requires auditing `buildOpponentContext()`'s existing query and every caller that currently
  relies on its `?? 0` fallback behavior, since removing the fallback will surface previously
  hidden "no result known" states that calling code must now handle explicitly.

### Risks and mitigations

- **A caller silently re-adds a zero-default** to avoid handling the new "unknown" state.
  Mitigated by this ADR's explicit, named prohibition and by issue #859 remaining open and
  citable until the fix is verified.

## Related records

- **Supersedes:** none.
- **Updates disposition of:** ARR-0056 (opponent score has two unreconciled sources) —
  disposition recorded as `DECISION_RECORDED` by this ADR; remains `IMPLEMENTATION_PENDING` until
  `buildOpponentContext()` and its callers are updated; `RESOLVED` once issue #859 is closed
  against this precedence rule with regression coverage. ARR-0056's original investigation history
  is preserved unchanged.
- **Related ADRs:** ADR-0170 (general conflicting-evidence principle); ADR-0171 (opponent
  tactical-evidence sibling decision).
- **Source:** Gate F Decision Register `DR-11` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-07 in PR #881.

## Implementation evidence

None yet. Issue #859 remains open and unfixed as of this ADR.

## Superseded by

None.

## History

### 2026-12-07

Record created from the Gate F PR #881 remediation, resolving `DR-11` (ARR-0056) per the product
owner's explicit decision. No implementation performed as part of this record.

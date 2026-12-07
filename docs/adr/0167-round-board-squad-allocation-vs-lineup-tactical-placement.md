# ADR-0167: Round Board owns squad allocation; Lineup owns exact tactical placement

## Status

Accepted

## Date

2026-12-07

## Context

Gate C's Round Board wave (`docs/ui-lab/gate-c-w2-candidates/POSITION_VOCABULARY_AND_PRECISION.md`)
found that Matchboard has two real, distinct position vocabularies — the 24-code
`CANONICAL_TACTICAL_POSITIONS` (ADR-0154, exact formation-slot identity) and the 14-/12-code
`SOURCE_ROLES`/`ExactRole` (ADR-0129, automatic-planning eligibility) — and that `Selection`
(Round Board's own model) has no position field at all (`prisma/schema.prisma`, confirmed). Gate
F's Decision Register (`DR-5`) framed the open question as whether Round Board should gain
exact-position precision at the cost of a new schema coupling, or stay scoped to squad allocation
with navigation to the Lineup/Formation editor for exact verification.

The product owner resolved this on 2026-12-07, consistent with the wave's own recommendation and
with `ADR-0163`'s ownership split: Round Board owns squad allocation; Lineup owns exact tactical
placement.

## Decision

- **Do not introduce tactical position fields into `Selection`** merely to support Round Board
  presentation. This holds regardless of which vocabulary (24-code or 14-/12-code) might otherwise
  be chosen — neither is added to `Selection`.
- **Round Board may expose relevant readiness and squad information** — who is selected, their
  eligibility/role status, and any player-profile-level signal already available without a
  tactical position field (e.g. `Player.primaryPosition` as a profile signal, never presented as a
  verified match-slot assignment).
- **Exact tactical verification and slot assignment belong to the Lineup/Formation editor.** Round
  Board must provide clear, contextual navigation to it (the already-shipped "Open Lineup →"
  affordance satisfies this requirement) rather than attempting to answer the exact-position
  question itself.
- **Any Round Board position-related information must clearly distinguish** a player-profile
  signal (e.g. a declared or evidence-derived primary position) from an actual match-slot
  assignment (which only the Lineup/Formation editor, backed by `MatchLineupAssignment`, can
  state authoritatively). Round Board must never present the former as if it were the latter.

## Consequences

### Positive

- Avoids a schema coupling Round Board does not actually need, and avoids treating
  `Player.primaryPosition` free text as validated tactical data.
- Resolves `AU-C3b` with no new engineering: the required navigation affordance is already
  shipped, so this unit reduces to confirming it meets the approved design, not building a new
  feature.
- Keeps the two vocabularies (ADR-0129, ADR-0154) scoped to their existing, correct owners rather
  than introducing a third context that would need to reconcile both.

### Negative

- Round Board's own surface permanently cannot answer "is this player in the right exact slot"
  without navigating away — this is an accepted, deliberate scope boundary, not a temporary gap.

### Risks and mitigations

- **A future Round Board enhancement quietly adds a position-like field** to work around this
  boundary. Mitigated by this ADR being the citable rule for review: any new `Selection` field
  resembling a tactical position should be checked against this decision first.

## Related records

- **Supersedes:** none.
- **Related ADRs:** ADR-0129 (automatic-planning eligibility vocabulary), ADR-0154 (canonical
  24-code tactical vocabulary) — both remain unchanged and scoped to their existing owners; this
  ADR only decides that neither extends into `Selection`. ADR-0163 (Selection/MatchLineup ownership
  split) — this ADR is a direct application of that split to Round Board specifically.
- **Source:** Gate F Decision Register `DR-5` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-07 in PR #881.

## Implementation evidence

The "Open Lineup →" navigation affordance this decision relies on already exists and is shipped
(cited in `DR-5`'s own analysis); no further implementation is required to satisfy this ADR for
`AU-C3b`.

## Superseded by

None.

## History

### 2026-12-07

Record created from the Gate F PR #881 remediation, resolving `DR-5` per the product owner's
explicit decision, affirming the Gate C W2 wave's own recommendation.

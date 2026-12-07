# ADR-0164: `ActualPositionInterval` is canonical for realised-position evidence

## Status

Accepted

## Date

2026-12-08

## Context

ARR-0052 (`Identified`) found that realised match positions — "what position did this player
actually play" — have two persisted representations: interval-derived evidence
(`ActualPositionInterval`) and a derived snapshot on `PostMatchPlayerActual.actualPositions`.
Gate F's Decision Register (`DR-2`) flagged this as not yet load-bearing for the adoption units
audited in Gates A–D (all confirmed readers use the interval-derived side via
`position-usage-history.ts`), but as directly relevant once a Gate G slice needs one authoritative
realised-position record — specifically the exact-slot validation and structured-proposal work
this ADR's sibling decisions (`ADR-0166`) will build toward.

The product owner resolved this on 2026-12-08: `ActualPositionInterval` is canonical going
forward.

## Decision

- **`ActualPositionInterval` is the canonical, authoritative source** for realised-position
  evidence. Every new consumer of "what position did this player actually play" must read from
  interval-derived evidence, never from `PostMatchPlayerActual.actualPositions` as an independent
  authority.
- **`PostMatchPlayerActual.actualPositions` may remain temporarily** as a derived compatibility
  snapshot for existing readers. It must not be treated as an independent source of truth by any
  *new* consumer introduced after this decision.
- **No records are deleted or migrated by this ADR.** Gate F is a specification phase; this
  decision records the destination, not the migration. Gate G implementation must:
  - identify every existing consumer of `PostMatchPlayerActual.actualPositions` and classify each
    as either already-equivalent to the canonical source (no action needed beyond confirming
    equivalence) or requiring migration to read from `ActualPositionInterval` instead;
  - define a safe, incremental replacement path — consumer by consumer, not a single big-bang
    cutover — with verification at each step that the two representations agree before a given
    consumer is switched;
  - decide, as a separate future step (not this ADR), whether `actualPositions` is eventually
    removed, kept as a read-only derived cache, or kept for some narrower compatibility purpose —
    this ADR does not require its removal, only that it stop being read as authoritative by new
    code.

## Consequences

### Positive

- Gives every future consumer (notably exact-slot validation and structured-proposal work) one
  unambiguous source to read, closing the "silent divergence" risk ARR-0052 identified.
- Makes no destructive change and requires no immediate migration, consistent with Gate F's
  specification-only scope.

### Negative

- Existing consumers of the derived snapshot are not fixed by this ADR alone; they remain a
  disclosed, tracked gap until Gate G's consumer-by-consumer migration work lands.
- Requires a real audit effort (enumerating every current reader of
  `PostMatchPlayerActual.actualPositions`) before migration can even be scoped precisely.

### Risks and mitigations

- **A new consumer is added that reads the snapshot anyway**, out of habit or because the interval
  API is less convenient. Mitigated by this ADR being the citable rule for code review: a PR
  introducing a new realised-position reader against `actualPositions` should be flagged against
  this decision.
- **The two representations silently disagree** for some already-migrated consumer. Mitigated by
  requiring verification (not just a code change) at each incremental migration step in Gate G.

## Related records

- **Supersedes:** none.
- **Updates disposition of:** ARR-0052 (realised match positions have two persisted
  representations) — disposition recorded as `DECISION_RECORDED` by this ADR (destination named:
  `ActualPositionInterval`); remains `IMPLEMENTATION_PENDING` for the consumer audit and migration
  work described above; `RESOLVED` only once every consumer reads the canonical source (or the
  snapshot's narrower retained purpose, if any, is itself separately decided). ARR-0052's original
  investigation history is preserved unchanged.
- **Related ADRs:** ADR-0166 (structured proposal contract) depends on this decision for exact-slot
  validation's realised-position inputs.
- **Source:** Gate F Decision Register `DR-2` (`docs/architecture/experience-convergence/
  DECISION_REGISTER.md`), product-owner decision recorded 2026-12-08 in PR #881.

## Implementation evidence

None yet. No records were migrated or deleted as part of this ADR.

## Superseded by

None.

## History

### 2026-12-08

Record created from the Gate F PR #881 remediation, resolving `DR-2` (ARR-0052) per the product
owner's explicit decision. No implementation or migration performed as part of this record.

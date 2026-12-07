# ARR-0056: Opponent-encounter score has two unreconciled sources

## State

Dispositioned

## Identified

2026-12-01

## Residue

The score of a previous encounter against a given opponent is read from two independent tables by
two different read paths, with no reconciliation between them:

1. **`OpponentSportingEvidence`** — read by `buildOpponentContext()`
   (`src/lib/matches/match-insights/opponent-context.ts`:
   `db.opponentSportingEvidence.findMany({ where: { matchId: { in: matchIds }, excludedAt: null }
   , select: { matchId: true, goalsFor: true, goalsAgainst: true } })`). This is the only score
   source for `PreviousEncounterSummary.goalsFor/goalsAgainst`, which feeds the compact Match
   Preparation memory (`MatchOpponentMemory`, via `buildOpponentMemoryViewModel()`).
2. **`PostMatchReport`** — read by `getOpponentHistory()` (`src/lib/audit/opponent-history.ts`:
   `db.postMatchReport.findMany({ where: { matchId: { in: matchIds }, status: { in: ["REPORTED",
   "LOCKED"] } }, select: { id: true, matchId: true, status: true, homeGoals: true, awayGoals:
   true } })`). This is the only score source for `OpponentMatchRecord.homeGoals/awayGoals`/
   `result`, which feeds `PreviousEncountersDisplay` on the real, full Opponent Detail page.

Nothing in the codebase asserts these two tables agree for the same match, and nothing
reconciles them if they do not. A match could have an `OpponentSportingEvidence` row with no
corresponding `LOCKED`/`REPORTED` `PostMatchReport` (or vice versa), or the two could record
different goal counts for the same match, and no part of the system would detect it — the compact
memory and the full history page would simply show two different scores for the same historical
meeting with no indication anything disagrees.

## Intended architecture

One owning source of truth for a completed match's score, read by both the compact opponent
memory and the full Opponent Detail history. Whether that owner is `PostMatchReport` (the more
general canonical result record) with `OpponentSportingEvidence` derived from it, or some other
reconciliation, is an architectural decision not made here.

## Evidence

- `src/lib/matches/match-insights/opponent-context.ts` — the `OpponentSportingEvidence` query and
  its `PreviousEncounterSummary.goalsFor/goalsAgainst` output.
- `src/lib/audit/opponent-history.ts` — the `PostMatchReport` query and its
  `OpponentMatchRecord.homeGoals/awayGoals`/`result` output.
- Confirmed via direct code audit against `main`@`ead124de7`, in the course of implementing Gate E
  Wave 4 (E04) (PR #858); see `docs/ui-lab/gate-e-w4-candidates/CURRENT_STATE_AUDIT.md` §B
  (BLK-E04-04). The Gate E W4 UI Lab fixture (`src/app/dev/ui-lab/gate-e/e04-opponent-context/
  shared/e04-fixture-builders.ts`) deliberately keeps both values numerically consistent by
  construction for its own synthetic data — a fixture-authoring choice this ARR notes production
  does not guarantee, not a fix to production.

## Impact

- A coach can see a different score for the same historical meeting depending on which surface
  (compact Match Preparation memory vs. full Opponent Detail page) they are looking at, with no
  explanation.
- The compact memory's own `goalsFor/goalsAgainst ?? 0` fallback (a related but distinct defect —
  tracked separately as a GitHub issue, not this ARR, since it is a single-implementation bug
  rather than a two-source conflict) is made worse by this residue: even when
  `OpponentSportingEvidence` is missing, `PostMatchReport` might have the real score, but
  `buildOpponentContext()` has no path to fall back to it.
- Any future automated evidence check (e.g. "does this opponent's record reconcile across
  surfaces") has no single source to check against.

## Containment

- Do not add a third score-bearing table or field for opponent-encounter results.
- Do not add ad-hoc cross-checking logic in a UI layer as a workaround — that would hide the
  duplication rather than resolve it.

## Resolution criteria

- One of the two tables (or a new derived view) is designated the canonical score source for a
  completed opponent encounter.
- Both `buildOpponentContext()` and `getOpponentHistory()` read from that one canonical source,
  directly or via a shared query.
- A reconciliation check or migration confirms existing `OpponentSportingEvidence`/
  `PostMatchReport` rows for the same match agree, or documents how disagreement is resolved.

## Disposition

**Decision recorded (ADR-0172, 2026-12-07): canonical Matchboard match results take precedence
for matches Matchboard recorded** — the finalized canonical match/post-match result is
authoritative when available and valid; `OpponentSportingEvidence` is a fallback for matches
Matchboard did not itself record, never a co-equal source. A missing score must render as missing,
never defaulted to zero; future/cancelled fixtures are excluded from completed-result claims.
**Implementation pending** — `buildOpponentContext()` and `getOpponentHistory()` have not yet
been updated to share one precedence rule, and issue #859 (the `?? 0` fallback bug this decision
directly resolves) remains open. Not yet `Resolved`.

## Related decisions

- ADR-0149 (Match Insights consolidation).
- ADR-0170 (conflicting evidence sources, general principle) and ADR-0172 (2026-12-07) — records
  the product owner's canonical-result-precedence decision for this specific residue, per Gate F
  PR #881's Decision Register `DR-11`.
- GitHub issue [#859](https://github.com/lagebj/matchboard/issues/859) — the related but distinct
  single-implementation bug (`buildOpponentContext()`'s own `?? 0` fallback fabricating a 0-0
  draw), filed alongside this ARR from the same investigation. That issue is about one function's
  bug; this ARR is about the two-source structural duplication it sits on top of. ADR-0172's
  decision directly governs issue #859's eventual fix.

## Related implementation

- `src/lib/matches/match-insights/opponent-context.ts`
- `src/lib/audit/opponent-history.ts`

## Supersedes

None.

## Superseded by

None.

## History

### 2026-12-01

Record created during Gate E Wave 4 (E04) implementation and remediation (PR #858).

### 2026-12-07

Gate F PR #881 remediation reconciled this ARR as Decision Register item `DR-11`. The product
owner decided (ADR-0172) that canonical Matchboard match results take precedence. State moved to
`Dispositioned`. Implementation (updating `buildOpponentContext()`/`getOpponentHistory()`, fixing
issue #859) has not started; this ARR remains open until it does.

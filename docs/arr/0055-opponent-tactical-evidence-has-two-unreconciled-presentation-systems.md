# ARR-0055: Opponent tactical evidence has two unreconciled presentation systems

## State

Dispositioned

## Identified

2026-12-01

## Residue

Two independent systems each compute and present "recurring tactical evidence against this
opponent," and neither is aware of the other:

1. **Match-insights pattern system** (`src/lib/matches/match-insights/opponent-context.ts`'s
   `buildOpponentPatterns()`): groups `OpponentEncounterObservation` rows by `phase`, derives a
   deterministic `CONSISTENT`/`MIXED`/`SINGLE_OBSERVATION` consistency and `RECENT`/`MIXED_AGE`/
   `OLD` recency per phase, and feeds `OpponentPreparationContext.opponentPatterns`. This is the
   only system `buildOpponentMemoryViewModel()` (`opponent-memory-view-model.ts`) reads, and is
   therefore the only tactical-evidence system the compact Match Preparation memory
   (`MatchOpponentMemory`) ever shows a coach.
2. **Tactical tendency system** (`src/lib/opponents/playing-style-query.ts`'s
   `getOpponentTacticalTendencies()`/`getOpponentTendencyOutcomes()`): a separate query path,
   rendered by `OpponentTacticalTendencySection`
   (`src/components/opponents/opponent-tactical-tendency-section.tsx`) on the real production
   Opponent Detail page (`src/app/(app)/o/[orgSlug]/opponents/[opponentTeamId]/page.tsx`).

Both are presented to the same coach, about the same opponent, under the same general heading
("what tactical evidence do we have against this opponent"), from the same `OpponentEncounter
Observation`/style-tag source data — but through two separate query/classification pipelines with
no shared vocabulary, no cross-check, and no single page that shows both side by side for
comparison. A coach reading Match Preparation's compact memory and then opening the full Opponent
Detail page is not told these are different systems, and has no way to notice if the two
disagree about whether a tendency is "real."

## Intended architecture

One owning tactical-evidence computation for "what is recurring against this exact opponent,"
consumed by both the compact Match Preparation memory and the full Opponent Detail page, so the
two surfaces can never present contradictory evidence about the same opponent. Which of the two
existing pipelines (or a merged successor) becomes that one owner is an architectural decision not
made here — this record exists so that decision happens deliberately, not by accident.

## Evidence

- `src/lib/matches/match-insights/opponent-context.ts` — `buildOpponentPatterns()`,
  `classifyConsistency()`, `classifyRecency()` (module-private).
- `src/lib/matches/match-insights/opponent-memory-view-model.ts` — `buildOpponentMemoryViewModel()`,
  the only reader of `opponentPatterns`.
- `src/components/matches/match-detail/match-opponent-memory.tsx` — `MatchOpponentMemory`, the only
  renderer of the compact memory's patterns.
- `src/lib/opponents/playing-style-query.ts` — `getOpponentTacticalTendencies()`,
  `getOpponentTendencyOutcomes()`.
- `src/components/opponents/opponent-tactical-tendency-section.tsx` — `OpponentTacticalTendencySection`.
- `src/app/(app)/o/[orgSlug]/opponents/[opponentTeamId]/page.tsx` — renders
  `OpponentTacticalTendencySection`, never `OpponentPattern[]` or anything derived from it.
- Confirmed via direct code audit against `main`@`ead124de7`, in the course of implementing Gate E
  Wave 4 (E04, "Opponent Detail / Previous encounter context" — PR #858), which deliberately did
  not reuse `OpponentTacticalTendencySection` for exactly this reason (see
  `docs/ui-lab/gate-e-w4-candidates/CURRENT_STATE_AUDIT.md` §C, BLK-E04-02 and
  `WAVE_SCOPE.md`'s "Not reused" list).

## Impact

- A coach cannot trust that "what we know about this opponent's tactics" means the same thing on
  every screen that claims to show it — the compact memory and the full detail page can disagree
  about which pattern qualifies, with no visible explanation.
- Any future UI work that needs opponent tactical evidence must choose one of the two existing
  systems (or duplicate the choice-point) without architectural guidance, risking a third parallel
  implementation.
- A fix to a classification rule in one system (e.g. the `≥2 encounters and ≥60%` consistency
  threshold) does not propagate to the other, so the two systems' outputs can silently drift
  further apart over time.

## Containment

- Do not build a third opponent-tactical-evidence computation. A caller needing this evidence
  must pick one of the two existing systems and record why, or escalate this ARR toward a
  decision.
- Do not add a dependency from either system onto the other's internal types/output as a
  shortcut to "reconciling" them without an explicit decision — that would create a third,
  informally-coupled state rather than resolving the duplication.
- Gate E W4's own UI Lab candidate (`src/app/dev/ui-lab/gate-e/e04-opponent-context/`) reuses only
  the match-insights pattern system (via the real `buildOpponentMemoryViewModel()`), deliberately,
  to avoid presenting a third narrative — this is a disclosed, directional design choice inside a
  non-production UI Lab candidate, not a resolution of this ARR.

## Resolution criteria

- One of the two systems is designated the canonical tactical-evidence source for "recurring
  evidence against this exact opponent," or a merged successor replaces both.
- Both the compact Match Preparation memory and the full Opponent Detail page read from that one
  canonical source.
- A test proves the compact memory and the full detail page agree on which patterns qualify for
  the same opponent/fixture, for at least one shared fixture.
- The non-canonical system's remaining callers are migrated or the system is removed.

## Disposition

**Decision recorded (ADR-0171, 2026-12-08): one canonical opponent-evidence interpretation, with
multiple contextual presentations** — Opponent Detail (comprehensive) and Match Preparation
(concise, decision-relevant summary) must both derive from the same underlying computation; the
decision does not mandate which of the two existing pipelines (or a merged successor) survives as
that one computation. **Implementation pending** — the match-insights pattern system
(`opponent-context.ts`) and the tactical tendency system (`playing-style-query.ts`) remain
unreconciled as of this update. Not yet `Resolved`.

## Related decisions

- ADR-0149 (Match Insights consolidation) — establishes `opponent-context.ts`'s own system but
  does not address the pre-existing `playing-style-query.ts` system.
- ADR-0152 (Coach Learning Loop) §6 — opponent memory.
- ADR-0170 (conflicting evidence sources, general principle) and ADR-0171 (2026-12-08) — records
  the product owner's "one interpretation, multiple presentations" decision for this specific
  residue, per Gate F PR #881's Decision Register `DR-10`.

## Related implementation

- `src/lib/matches/match-insights/opponent-context.ts`
- `src/lib/matches/match-insights/opponent-memory-view-model.ts`
- `src/components/matches/match-detail/match-opponent-memory.tsx`
- `src/lib/opponents/playing-style-query.ts`
- `src/components/opponents/opponent-tactical-tendency-section.tsx`
- `src/app/(app)/o/[orgSlug]/opponents/[opponentTeamId]/page.tsx`

## Supersedes

None.

## Superseded by

None.

## History

### 2026-12-01

Record created during Gate E Wave 4 (E04) implementation and remediation (PR #858), where the two
systems' divergence was confirmed by direct code audit while deciding which tactical-evidence
source the new UI Lab candidate should reuse.

### 2026-12-08

Gate F PR #881 remediation reconciled this ARR as Decision Register item `DR-10`. The product
owner decided (ADR-0171) on one canonical interpretation with multiple presentations. State moved
to `Dispositioned`. Reconciliation of the two existing pipelines has not started; this ARR remains
open until it does.

# ARR-0051: `Selection` and `MatchLineup` are two unsynced, competing "who's playing" models

## State

Dispositioned

## Identified

2026-09-21

## Residue

Matchboard has two independent Prisma models that both claim to represent "who is playing a
League match," edited on two different pages, with no synchronization or cross-referencing
constraint between them:

- **`Selection`** (`role` of `CORE`/`SUPPORT`/`BACKFILL`/`DEVELOPMENT`/`CONFIDENCE_REBUILD`,
  `status` of `DRAFT`/`FINALIZED`) — edited exclusively via the **Round Board**
  (`/o/[orgSlug]/rounds/[matchRoundId]`, `src/components/round/round-board.tsx`), through
  `src/app/(app)/rounds/[matchRoundId]/draft-selection-actions.ts` /
  `src/lib/selection/manual-draft-edit.ts`.
- **`MatchLineup`/`MatchLineupAssignment`** (formation-slot based: a `Formation` made of
  `FormationSlot`s, one `MatchLineup` per match/team, `MatchLineupAssignment` rows binding a
  `playerId` to a `slotId`) — edited via the **Tactics/formation panel** on the match detail page
  (`src/components/matches/match-tactics-panel.tsx`), through
  `src/app/(app)/matches/lineup-actions.ts`.

Nothing keeps these in agreement. `MatchLineupAssignment.playerId` is not validated against the
match's `Selection` rows — a coach can assign a player to a formation slot who has no `Selection`
row for that match round at all (e.g. was never drafted in, or was marked `BACKFILL`/excluded),
and neither UI surfaces the conflict.

This residue was discovered as the root cause of a live production bug: a coach swapped a player
in the Tactics panel (`MatchLineup`), expecting the AI Advisor (`lineup_review` capability) to
react, but nothing happened. Direct production Postgres inspection (Neon CLI, project
`mute-mode-75031528`) proved the edit *did* persist —
`MatchLineup.updatedAt` matched the edit's timestamp to the second — but
`buildLineupReviewContext()` (`src/lib/ai/context/lineup-review.ts`) only ever reads `Selection`,
and `lineup-actions.ts` never called `triggerAiCapability` at all before this session's fix (see
"Related implementation"). `AiAdvisorJob`/`AiAdvisorReview` had zero rows for the affected match
and for the entire organisation, confirming no signal had ever fired for this data path.

## Intended architecture

`06_AI_CAPABILITY_CONTRACTS.md` (`.matchboard-work/matchboard-ai-advisor-implementation-bundle/`)
explicitly lists "formation; starting positions" as intended `lineup_review` input — i.e. the
original design already assumed a single, unified notion of "who's playing and in what shape"
that both models only partially and separately implement today. Per `PRINCIPLES.md`'s
shared-domain-meaning expectation (also the basis of ARR-0038's resolution), a match's playing
squad and its on-pitch shape should be one consistent, single-sourced concept, not two documents
that can silently disagree.

## Evidence

- `prisma/schema.prisma` — `Selection` model (~line 376) and
  `MatchLineup`/`MatchLineupAssignment`/`Formation`/`FormationSlot` models (~lines 505-585): two
  disjoint schemas, no foreign key or constraint linking `MatchLineupAssignment.playerId` to a
  `Selection` row for the same match/round.
- `src/lib/ai/context/lineup-review.ts` — `buildLineupReviewContext()` reads only `Selection`;
  never reads `MatchLineup`/`MatchLineupAssignment`.
- `src/app/(app)/matches/lineup-actions.ts` — before this session, zero
  `triggerAiCapability`/AI-trigger calls anywhere in the file, despite being a full mutation
  surface for match-day composition.
- `src/app/(app)/rounds/[matchRoundId]/draft-selection-actions.ts` — the sibling file with a
  correct, pre-existing `triggerLineupReview()` pattern for the `Selection` path only.
- Direct production DB evidence (Neon CLI, `matchboard_app` role, database `neondb`, production
  branch `br-little-math-alhf7n5x`): for match "Hvit vs Huringen 1"
  (`id: cmsfxyawg000604ky1u3sigrc`), `Selection.updatedAt` remained frozen at `2026-09-03` across
  a live user-driven edit attempt, while a separate edit produced
  `MatchLineup.updatedAt = 2026-09-21 17:28:45.168` matching the user's action exactly —
  proving the two models are written independently and that only one of them ever triggered
  anything.
- `.matchboard-work/matchboard-ai-advisor-implementation-bundle/06_AI_CAPABILITY_CONTRACTS.md`
  (~lines 121-148) — lists formation/starting-position data as intended `lineup_review` scope,
  which the current context builder does not fulfill.

## Impact

- **AI Advisor blind spot in the trigger (fixed a previous session) and in the reviewed content
  itself (fixed this session):** `lineup-actions.ts` now enqueues a `LINEUP_REVIEW` job on a
  Tactics-panel edit, and `buildLineupReviewContext()` (`src/lib/ai/context/lineup-review.ts`)
  now also reads `MatchLineup`/`MatchLineupAssignment`/`FormationSlot` for this match's own team,
  embedding each assigned player's formation-slot role as `assignedPosition` on their squad fact
  (alongside the pre-existing `position`, sourced from `Player.primaryPosition`), plus a richer
  `formation.lineup` fact (the Tactics panel's actual named formation and assigned-player count)
  when a lineup exists. Confirmed live in production (Neon CLI): two matches with real,
  same-day `MatchLineupAssignment` edits and no corresponding `Selection` change ("Hvit vs
  Huringen 1", "Rød vs Skiold Rød") previously had lineup-review context that could not reflect
  those edits at all -- it now does.
- **Data-integrity risk beyond AI Advisor (still open):** any other current or future feature that
  assumes "who's playing" lives in one place risks reading the wrong (or a stale) model. No
  enforcement prevents `MatchLineupAssignment.playerId` from naming a player absent from
  `Selection` entirely.
- **Coach-facing confusion risk (still open):** the Round Board and the Tactics panel can show
  different, unreconciled pictures of the same match's squad, with no visible warning to the
  coach that they are two different data sources.
- **Not yet investigated:** whether matchday-responsibility, round-finalization, or post-match
  reflection features consume either model in a way that would surface (or hide) this
  divergence; whether an existing production match already has drifted `Selection`/
  `MatchLineup` data as a result.

## Containment

- Do not add new AI Advisor (or other) domain-trigger or context-building logic that reads only
  one of `Selection`/`MatchLineup` without explicitly considering the other; new logic should at
  minimum document which model it intentionally ignores and why. `lineup_review` is the one
  documented exception now that it deliberately reads both: `Selection` for role/eligibility,
  `MatchLineup` for on-pitch slot/position.
- Do not introduce a third parallel "who's playing" representation to work around this
  residue.
- Any new consumer of match squad/lineup data should ask which of the two current models is
  authoritative for its use case rather than assuming one is the single source of truth.

## Resolution criteria

Decided by ADR-0163 (2026-12-07, Gate F PR #881 remediation, Decision Register `DR-1`): option
(b) — `Selection` and `MatchLineup` remain two intentionally separate concerns (squad
allocation/eligibility vs. tactical placement), bound by an explicit, enforced consistency
contract, not merged. Resolution now requires: implementing the consistency-contract enforcement
at every lineup-mutation boundary (a lineup assignment may only reference a currently
selected/eligible participant), a reconciliation pass over existing lineup-assignment data created
before the contract existed, and the concurrency protection ADR-0165 (`DR-3`) adds at the same
boundary. The `lineup_review` context-builder gap specifically (the concrete, user-facing symptom
this ARR was opened for) was already closed in 2026-09-22, before this decision, by reading both
models for their already-distinct, non-conflicting facts (role vs. position) — that fix remains
valid and consistent with ADR-0163's chosen direction.

## Disposition

This ARR is not yet `Resolved` — it becomes `Resolved` only once the implementation-pending items
below actually ship. A decided architecture is not the same as an implemented one.

**Architecture decided (ADR-0163):**

- `Selection` owns League squad participation and eligibility.
- `MatchLineup` owns tactical formation and on-pitch placement.
- The two models remain distinct — no merge, no third representation.
- ADR-0163 requires an explicit, enforced consistency contract between them.

**Implementation pending:**

- Mutation-boundary consistency enforcement (a lineup assignment may only reference a currently
  selected/eligible participant).
- Existing-data reconciliation over lineup-assignment data created before the contract existed.
- Concurrency protection under ADR-0165, at the same mutation boundary.
- Regression verification proving the enforcement actually closes the data-integrity and
  coach-facing confusion risks recorded under "Impact" above.

**Previously resolved (unaffected by, and consistent with, ADR-0163's later decision):**

- The `lineup_review` context-builder blind spot: `buildLineupReviewContext()` reads
  `MatchLineup`/`MatchLineupAssignment`/`FormationSlot` for the match's own team and embeds the
  coach's actual formation-slot assignment (`assignedPosition`) and formation
  (`formation.lineup`) as facts the Advisor can see and cite, alongside the pre-existing
  `Selection`-derived role/eligibility facts (fixed 2026-09-22, before ADR-0163 existed).
- The missing AI-trigger gap in `lineup-actions.ts` (fixed 2026-09-21).

## Related decisions

ADR-0163 (2026-12-07) — records the product owner's decision to keep `Selection` and
`MatchLineup` distinct with an enforced consistency contract, per Gate F PR #881's Decision
Register `DR-1`. ADR-0165 (optimistic concurrency) applies to the same mutation boundary.

## Related implementation

This session's earlier fix (trigger-gap only, not a resolution of this residue):
`src/app/(app)/matches/lineup-actions.ts` gained a `triggerLineupReview()` helper (mirroring
`draft-selection-actions.ts`), wired into `changeMatchLineupFormation`, `assignPlayerToSlot`, and
`removePlayerFromSlot`. Regression test:
`src/app/(app)/matches/__tests__/lineup-actions-ai-trigger.test.ts`.

This session's follow-up fix (context-builder gap): `src/lib/ai/context/lineup-review.ts` now
queries `MatchLineup`/`MatchLineupAssignment`/`FormationSlot` for the match's own team and embeds
`assignedPosition` per squad fact plus a `formation.lineup` fact, alongside the pre-existing
evidence-ref-embedding fix (see ADR/PR discussing the evidence-ref bug across all five capability
context builders, shipped in the same change). Regression test added:
`src/lib/ai/context/__tests__/lineup-review.test.ts`'s "surfaces the Tactics panel's
formation-slot assignment as assignedPosition, distinct from the player's primaryPosition".

## Supersedes

None.

## Superseded by

None.

## History

- 2026-09-21: Identified while diagnosing a live production report ("AI Advisor never appears")
  via direct Neon Postgres forensics; the immediate trigger-gap symptom was fixed in the same
  session, this ARR documents the deeper, still-open model duplication that caused it.
- 2026-09-22: Fixed the `lineup_review` context-builder gap itself (found while investigating a
  separate, unrelated AI Advisor bug -- capability context builders never embedding literal
  `evidenceRef` strings for the provider to cite). `buildLineupReviewContext()` now reads
  `MatchLineup`/`MatchLineupAssignment`/`FormationSlot` and surfaces the coach's actual
  formation-slot position assignment as a fact, closing the concrete symptom this ARR was opened
  for while leaving the underlying `Selection`/`MatchLineup` duplication itself open pending an
  ADR.
- 2026-12-07: Gate F PR #881 remediation reconciled this ARR as Decision Register item `DR-1`.
  The product owner decided (ADR-0163) to keep the two models distinct with an enforced
  consistency contract, rather than merging them. State moved from `Identified` to
  `Dispositioned`. Implementation (consistency-contract enforcement, existing-data
  reconciliation) has not started; this ARR remains open until it does.


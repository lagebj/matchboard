# Gate E W4 — Current-State Audit (E04)

Audit of what production already does, performed before any candidate file was written, per the
mission brief's required order. Every claim below is sourced from reading the named file directly
in this session — not inferred from a prior wave's memory.

## A. Opponent identity

- **Exact matching.** Every opponent-history query in this codebase is scoped by `opponentTeamId`
  — a foreign key, never a name match. `buildOpponentContext()`
  (`src/lib/matches/match-insights/opponent-context.ts`) queries
  `db.match.findMany({ where: { opponentTeamId, organisationId, id: { not: excludeMatchId } } })`.
  `getOpponentHistory()` (`src/lib/audit/opponent-history.ts`) queries by `opponentTeamId` and
  `team.footballGroupId`. Neither ever matches on `opponent` (the free-text display string) or on
  reputation/league/club knowledge. This satisfies ADR-0149 Decision 3/4's "exact opponent
  identity is a first-class boundary" directly from the source, not merely from its own comment.
- **Organisation/football-group boundary.** `buildOpponentContext()` scopes by `organisationId`;
  `getOpponentHistory()` scopes by `footballGroupId` (a broader boundary than a single
  organisation — intentional, since one football group can span multiple teams/organisations
  sharing the same canonical opponent history). These are two different, deliberately-chosen
  tenancy boundaries for two different read paths; neither is a bug, but a reader should not
  assume "opponent history" always means the same scope everywhere.
- **Multiple squads vs one opponent.** Nothing in either module groups or distinguishes by squad;
  `OpponentTeam` is keyed at the organisation/football-group level, not per-squad. A squad-level
  distinction, if ever needed, does not exist today — out of this wave's scope (E04's acceptance
  question names "Match Preparation", not squad-comparison).
- **Current-match leakage into history.** `buildOpponentContext()` explicitly excludes the current
  match via `id: { not: params.excludeMatchId }` — the current match can never appear in its own
  history. `getOpponentHistory()` has no such exclusion parameter at all; a caller must pass a
  match-list query that does not include the match being prepared. This wave's fixture never
  constructs a case where the upcoming match could leak into its own history (`DATA_TRUTH_AND_
  FIXTURES.md`), but the production contract does not defend against a future caller doing this —
  disclosed as BLK-E04-03 (`BLOCKERS.md`), not fixed here.
- **Future/cancelled fixtures as "previous encounters."** `buildOpponentContext()`'s query has no
  date filter (`startsAt` ordering only, no `startsAt: { lt: now }` clause) — a future-dated match
  against the same opponent (e.g. a second fixture already scheduled later this season) would
  appear in `previousEncounters` with whatever score it happens to have (none, if unplayed). A
  cancelled match is not excluded by status either; it would appear with `goalsFor: 0,
  goalsAgainst: 0` via the `?? 0` fallback below. This is the same underlying defect as BLK-E04-01,
  not a second one.
- **Unlinked opponent profile.** `buildOpponentContext()` returns `EMPTY_CONTEXT` immediately when
  `opponentTeamId` is `null`. `getOpponentHistory()` returns `null` (not an empty object) when no
  `OpponentTeam` row resolves. These are the two real, distinct "no identity" paths this wave's
  fixtures model (`history-unknown/fixtures.ts`'s `unlinkedOpponentContext`/
  `unlinkedOpponentHistory` variant).

## B. Evidence quality

- **Qualifying previous encounter.** Any `Match` row with the same `opponentTeamId` qualifies for
  `buildOpponentContext()`, capped at the 5 most recent by `startsAt` (`MAX_PREVIOUS_ENCOUNTERS =
  5`). `getOpponentHistory()` has no cap — every match ever played against that opponent is
  returned.
- **Completed result.** `buildOpponentContext()` sources `goalsFor`/`goalsAgainst` from
  `OpponentSportingEvidence` (`db.opponentSportingEvidence.findMany(...)`), filtered to
  `excludedAt: null`. `getOpponentHistory()`/`PreviousEncountersDisplay` instead source
  `homeGoals`/`awayGoals` from `PostMatchReport`, filtered to `status: { in: ["REPORTED",
  "LOCKED"] }`. **These are two independent evidence sources for the same semantic fact** (what
  was the score against this opponent) — nothing in the codebase reconciles them, and nothing
  guarantees they agree for the same match (a sporting-evidence row can exist without a locked
  report, or vice versa). This is a genuine, pre-existing architectural duality, not introduced by
  this wave; filed as BLK-E04-04 for a future reconciliation decision, not resolved here.
- **Observation association.** `OpponentEncounterObservation` and `PostMatchReport.teamNote` are
  joined to a previous encounter purely by `matchId` (`Promise.all` of three separate `findMany`
  calls keyed by the same `matchIds` array, then `Map`-joined). One match can have at most one
  `OpponentEncounterObservation` row (no array) — multiple coach observations about the same
  match are not representable in the current schema; a later edit replaces the row rather than
  appending to a history.
- **Superseded/incomplete evidence exclusion.** `OpponentSportingEvidence` has an `excludedAt`
  column, honoured by `buildOpponentContext()`'s own `excludedAt: null` filter. No equivalent
  exclusion exists for `OpponentEncounterObservation` or `PostMatchReport` — a report, once
  `LOCKED`, is treated as final input with no superseding mechanism visible to this read path.
- **Pattern consistency/recency derivation.** `buildOpponentPatterns()` groups
  `OpponentEncounterObservation` rows by `phase`, collapses to one polarity per match (newest
  `createdAt` wins when duplicates exist for the same match/phase — which cannot currently happen
  given the one-row-per-match schema constraint above, but the code defends against it anyway),
  then classifies via `classifyConsistency()`/`classifyRecency()` exactly as this module's own doc
  comments state (reproduced verbatim in `fixtures.ts`'s own comments and independently
  re-verified by `__tests__/fixture-integrity.test.ts`, never trusted from the literal alone).
- **Sparse-evidence communication.** `buildOpponentMemoryViewModel()` already excludes
  `SINGLE_OBSERVATION` patterns from the compact memory and caps recent encounters/patterns at
  3/2. Nothing in production currently states the evidence-coverage ratio explicitly (e.g. "4 of 5
  meetings have a recorded observation") — this wave's Opponent Detail composition adds that
  disclosure as a directional, UI-Lab-only addition (`VISUAL_VS_CURRENT.md`).
- **Unknown-score representation — the real defect (BLK-E04-01).** `buildOpponentContext()`:
  `goalsFor: sporting?.goalsFor ?? 0, goalsAgainst: sporting?.goalsAgainst ?? 0` —
  `PreviousEncounterSummary.goalsFor/goalsAgainst` are non-nullable `number`. When no
  `OpponentSportingEvidence` row exists for an encounter (a played match with a score nobody
  recorded as sporting evidence, or a cancelled fixture that still falls inside the 5-match
  window), this collapses to a literal `0`. `buildOpponentMemoryViewModel()`'s `resultLabel()`
  then formats that as `"Drew 0-0"` — a **fabricated result**, not a disclosed absence. This is
  the exact concern the mission brief's §9 names. Verified by reading both files directly (not
  merely trusting their own comments); confirmed NOT exercised by this wave's own fixture (every
  encounter inside the 5-match cap is given a real `sportingGoalsFor/Against` pair —
  `DATA_TRUTH_AND_FIXTURES.md`). Not fixed here (`BLOCKERS.md`): the production contract would
  need `goalsFor: number | null` and every consumer updated, a domain-contract change outside
  this wave's UI-Lab-only authority.
  By contrast, `getOpponentHistory()`'s `OpponentMatchRecord.homeGoals/awayGoals` are already
  correctly nullable (`number | null`) and `result` is `"won" | "drawn" | "lost" | null` — the
  full Opponent Detail page's own `PreviousEncountersDisplay` already renders an unrecorded result
  as `"—"`, never a fabricated draw. The defect is specific to the compact Match-Preparation-memory
  path, not to opponent history in general.

## C. Presentation

- **Opponent Detail information hierarchy (production, `src/app/(app)/o/[orgSlug]/opponents/
  [opponentTeamId]/page.tsx`).** Top-to-bottom: title → Won/Drawn/Lost tiles → four flat KPI tiles
  (encounters/observations/concerns/latest-concern) → `SportingLevelSection` →
  `OpponentTacticalTendencySection` → `OpponentCombinationSituationalSummary` →
  `OpponentCombinationEvidenceSection` → a full encounter-history table/card list. This is a
  **different, larger evidence system** from the one `opponent-context.ts`/
  `opponent-memory-view-model.ts` compute: `OpponentTacticalTendencySection` reads
  `getOpponentTacticalTendencies()`/`getOpponentTendencyOutcomes()`
  (`src/lib/opponents/playing-style-query.ts`), not `OpponentPattern[]`. **Production's real
  Opponent Detail page and Match Preparation's compact memory do not share one tactical-pattern
  presentation today** — this is the real architectural gap the mission brief's §10 anticipates
  ("These contexts serve different purposes... but connect") without naming it directly. This
  wave's candidate deliberately reuses the SAME `OpponentMemoryViewModel.patterns` on both of its
  own panels (so the two panels can never disagree with each other), but that is the candidate's
  own directional choice, not a reflection of the two real production surfaces already agreeing —
  disclosed as BLK-E04-02.
- **Compact Match Preparation memory (production, `match-opponent-memory.tsx`).** Already correct
  and already live: identity → recent encounters (max 3) → recurring patterns (max 2, with
  qualifier) → "View full opponent context" link. Renders `null` entirely when `hasHistory` is
  `false` — a deliberate, correct choice this wave does not change (mission brief §8).
- **Encounter ordering.** Both `buildOpponentContext()` (`orderBy: { startsAt: "desc" }`) and
  `getOpponentHistory()` (`orderBy: { startsAt: "desc" }`) order newest-first, consistently.
- **Result orientation.** `getOpponentHistory()` orients W/D/L and goals to "our team" via
  `computeMatchOutcome()` (a real, exported, pure function, reused directly by this wave's
  fixtures rather than re-implemented). `PreviousEncounterSummary.goalsFor/goalsAgainst` are
  already team-relative by construction (no further orientation needed at that layer).
- **Navigation between Match Preparation and Opponent Detail.** `MatchOpponentMemory`'s own
  `opponentTabHref` prop already exists and is wired by its caller to a `?tab=opponent-context`
  query param in the real Match Details page (confirmed via
  `match-opponent-context-panel.tsx`/`MatchOpponentContextPanel`'s own "View opponent detail"
  button, which links to a real `opponentDetailHref`). **Production can already navigate one way**
  (Match Preparation → Opponent Detail, via the match's own Opponent Context tab → a separate
  `/opponents/[opponentTeamId]` page) but that Opponent Detail page has **no link back to the
  specific match being prepared** — it links only to each historical match's own `/matches/
  [matchId]`, never to "the match I came here to prepare for." This is BLK-E04-05, the concrete
  production gap this wave's "Review this evidence in Match Preparation" interaction is modelling
  a fix for, directionally, without changing the real page.

## D. Existing architectural limitations (not fixed in this wave)

- BLK-E04-01 — `buildOpponentContext()`'s `?? 0` fallback can fabricate a `0-0` draw for an
  encounter with no recorded sporting evidence (§B above).
- BLK-E04-02 — production's real Opponent Detail page and Match Preparation's compact memory use
  two different, non-reconciled tactical-evidence systems (§C above).
- BLK-E04-03 — `buildOpponentContext()`'s history query has no date filter; a future-dated or
  cancelled fixture against the same opponent is not excluded from "previous encounters" purely by
  the query shape (only by callers happening not to construct that case) (§A above).
- BLK-E04-04 — `OpponentSportingEvidence` and `PostMatchReport` are two independent sources for
  the same score fact, with no reconciliation (§B above).
- BLK-E04-05 — the real Opponent Detail page has no link back to a specific in-progress match
  preparation (§C above).

Each is recorded in `BLOCKERS.md` with its exact disposition (none are fixed in this UI-Lab-only
design PR, per the mission brief's explicit instruction not to correct production functionality
here). Per `docs/agents/issue-and-arr-workflow.md`'s three-way test: BLK-E04-01 and BLK-E04-03
(same function, no competing source of truth) are filed together as GitHub issue
[#859](https://github.com/lagebj/matchboard/issues/859); BLK-E04-05 (a missing capability, not a
competing truth) is GitHub issue [#860](https://github.com/lagebj/matchboard/issues/860);
BLK-E04-02 and BLK-E04-04 (each a genuine two-competing-source mismatch) are
`docs/arr/0055-opponent-tactical-evidence-has-two-unreconciled-presentation-systems.md` and
`docs/arr/0056-opponent-score-has-two-unreconciled-sources.md` respectively. None of the four were
already tracked by an existing issue or ARR (checked before filing).

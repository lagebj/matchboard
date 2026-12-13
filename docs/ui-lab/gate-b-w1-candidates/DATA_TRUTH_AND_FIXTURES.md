# Gate B W1 — Data Truth and Fixtures

All four candidates use deterministic, synthetic, in-memory fixtures — no database, no network
call, no production mutation. Fixed UTC clocks only (never `Date.now()`). Fixture source:
`src/app/dev/ui-lab/gate-b/shared/match-b-fixture.ts` plus each scenario's own `fixtures.ts`.

## Per-scenario fixture summary

| Scenario | Fixture ID | What's deliberately true about the data |
|---|---|---|
| B01 | `gate-b-w1-b01-planned-ready` (fixtureVersion **2**) | 8-player squad, 7 of 7 tactical slots filled, 1 genuine bench reserve (Vetle). `MatchPreparationInput` reports real complete booleans (`squadSelectedCount: 8`, `squadTarget: 8`, `hasLineup: true`). 2 Match Insights (`DETERMINISTIC`) — both reclassified under B1-R3 to claims the fixture genuinely backs: opponent history resolves to the two real `recentEncounters` match ids, RCM exposure resolves to two real `b01TobiasRcmAppearanceRecords`. The Edit Lineup reducer (`withTacticalAssignment`, B1-R2) explicitly displaces whoever occupies the target slot — assigning Vetle to LCM removes Sindre from it, never leaves both occupying it. A same-match AFTER-state companion (`b01-planned-ready/after/`, B1-R4) shares this exact identity, now `done` with a 2-1 result. **B1-R6**: `opponentMemory.patterns` is now `[]` — the former "presses high in the first 15 minutes" claim had no backing beyond two result-only `recentEncounters` records, which cannot support a tactical-behavior claim. **B1-R7**: `fixtureSha256`'s hash input now includes `b01TobiasRcmAppearanceRecords` (previously excluded despite backing `insight-gb1-2`'s evidence). |
| B02 | `gate-b-w1-b02-planned-incomplete` | 5 of 8 target squad slots selected, 0 tactical positions assigned, `hasLineup: false`, `hasPlannedRotation: false` — all real booleans from `buildMatchPreparationDisplayItems()`, never an invented percentage. `opponentMemory: null` and `matchInsights.totalCount: 0` are the real components' own honest "nothing here" states. |
| B03 | `gate-b-w1-b03-completed-sparse` | Final score 6-4 (own win), exactly **one** `MatchTimelineItem` logged (`GOAL_FOR`, minute `23'`, `assistPlayerName: null`). The score and the chronology are intentionally inconsistent in completeness — the real-world rule this exercises. The single goal has a known minute, so `buildMatchFlowChronology()` is `trustworthy: true`, but its cumulative tally ends at "1-0" — genuinely different from 6-4. This specific case is the design-audit finding #2 PROPOSED_REFINEMENT demonstrates (see `VISUAL_VS_CURRENT.md`/`BLOCKERS.md`), computed by the new `chronologyReconcilesWithFinalScore()` helper. |
| B04 | `gate-b-w1-b04-completed-rich` (fixtureVersion **2**) | Final score 4-1, **seven** timeline items (4 `GOAL_FOR`, 1 `GOAL_AGAINST`, 1 `ROTATION`, 1 `MATCH_END`) that reconcile exactly with the score. Two goals carry `assistPlayerName` + `sourceIsCanonicalLiveEvent: true` (the only condition under which a real assist pairing is ever shown); the other two goals are un-paired, exactly like B03's, because they're report-fallback rows. One `AI`-sourced, `HIGH`-confidence Match Insight, rewritten under B1-R3 to claim only what's provable: 2 `evidenceRefs` resolving to this match's `evt-gb4-goal-1` and a genuinely distinct prior match's `evt-gb4-prev-1-goal-1` (`B04_PRIOR_MATCH_ID`, 20 Sep 2026 vs Krokstadelva IL) — a real second source, not the same match's second (unrelated, Kasper-assisted) goal miscounted as a second match. `whatThisMatchAddedInput.observationCount` is backed by `b04FootballObservations` (2 real records). **B1-R6**: `firstTimeCanonicalPositions` is now `[]` — the `ROTATION` item's `secondaryPlayerName` field records Tobias *leaving* the match at 40' (per `MatchTimelineItem`'s own type contract, `secondaryPlayerName` is "the player coming off"), not arriving at a new position, and carries no position field at all either way. **B1-R7**: `fixtureSha256`'s hash input now includes `b04CombinationSourceRecords` (previously excluded despite being the material second-match evidence for the Noah/Sindre insight). |

## The no-assist-pairing rule (ADR-0147 §5)

> "a real annotation event's `correctsEventId` references the goal's `clientEventId`... the
> Prisma schema has no `Goal.assistId`/`Assist.goalId` linkage, so no such pairing can ever be
> proven from report data alone."

Enforced by test (`b03-completed-sparse/__tests__/fixtures.test.ts` and
`b04-completed-rich/__tests__/fixtures.test.ts`): `assistPlayerName` is only ever non-null on a
`sourceIsCanonicalLiveEvent: true` item.

## Forbidden fields — never present

Possession, expected goals (xG), shots, cards, numeric player ratings, opponent history beyond
what `OpponentMemoryViewModel` already supports, and "Player of the Match" appear nowhere in any
Gate B fixture or rendered page. Enforced by a case-insensitive substring test in every
`fixtures.test.ts` file.

## Why four real mid-level components are NOT reused (disclosed, not worked around)

- **`MatchTacticsPanel`** — self-fetches the lineup and Match Insights client-side and mutates via
  real server actions (`assignPlayerToSlot`, absence/add-player actions) when `planningEditable`.
  Not fixture-injectable today — the same class of gap Gate A's W4 disclosed for
  `AssistantCoachHypothesisPanel` (W4-BLK-10). B01/B04 instead compose `TouchlinePlanningPitch`
  (read-only) directly, the same pattern Gate A's A07 already established for exactly this
  reason. *Later status (Gate G Slice G2, 2026-12-13 — appended, the finding above is the
  historical Gate B W1 condition and is left as written):* the production `MatchTacticsPanel` now
  has a typed `injection` seam (`match-tactics-panel-injection.ts`) covering its reads, mutations
  and nested controls, removing this technical blocker. B01/B04 have **not** been changed to mount
  it — that adoption is later `AU-B1` work (`docs/architecture/experience-convergence/GATE_G_STATUS.md`
  §Slice G2).
- **`PlanVsRealityPanel`** — calls `getRotationVsActualAction(matchId, teamId)`, a real server
  action, on mount. No production equivalent exists that renders from a plain `RotationVsActualSummary`
  prop. Omitted from B04 rather than re-implemented with a parallel, divergent presentation.
- **`PlannedPlayingTimePanel`** — same shape of gap, via `getPlannedPlayingTimeAction`. Omitted
  from B01.
- **`CoachingIntentSelector`/`MatchFormatOverrideControls`** — real mutating form controls, not
  required to satisfy any B01-B04 register requirement. Omitted entirely; no coaching intent is
  shown in this wave's candidates (an earlier revision tried to compensate with a `DecisionBanner`,
  which duplicated `MatchPreparationWidget` instead of adding real coaching-intent content — see
  `VISUAL_VS_CURRENT.md` design-audit finding #1 — so it was removed rather than kept).

None of these omissions reduce B01-B04's register requirements to something untrue — they are
scope reductions, explicitly logged here and in `BLOCKERS.md`, not silent gaps.

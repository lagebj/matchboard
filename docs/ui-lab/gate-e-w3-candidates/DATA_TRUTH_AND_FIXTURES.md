# Gate E W3 — Data Truth and Fixtures (E03, E07)

## Determinism

No fixture uses `Date.now()` or any clock-dependent default. Every date is a fixed ISO string:

- E03: `2027-06-07T00:00:00.000Z` (default `newestObservationDate` fallback in the sparse/rich
  recurring-pattern helper), `2027-05-30T00:00:00.000Z`/`2027-05-23T00:00:00.000Z` (rich season's
  own recurring-pattern/movement dates), `2026-10-28T00:00:00.000Z` (the previous season's own
  recurring-pattern date).
- E07: `2027-02-14T00:00:00.000Z`/`2027-05-23T00:00:00.000Z` (pressing pattern's
  `firstObservedAt`/`lastObservedAt`), `2027-03-01T00:00:00.000Z`/`2027-05-30T00:00:00.000Z`
  (defensive-transition pattern).

Both `e03-season-review/*/page.tsx` and `e07-seasonal-themes/*/page.tsx` are plain React Server
Components with no client-side state, no `useState`/`useEffect`, and (for E07) no searchParams at
all — deterministic render for a given fixture, no animation, no hydration-order dependency.

## Fixture provenance and source classification

All fixtures are `SYNTHETIC_LABELED` (per `21_FIXTURE_CAPTURE_AND_AUTHORITY.md`'s evidence-level
vocabulary) — invented numbers, never reconstructed from a real screenshot or real organisation
data, but run through the real domain functions (`buildSeasonReviewViewModel()`,
`presentPattern()`) rather than hand-authored view-model strings.

### E03 fixtures (`e03-season-review/shared/season-review-fixtures.ts`)

- `buildE03SparseFixture()` — `SeasonReviewViewModelInput` with `totalPlayers: 9`,
  `playersWithoutCoreOpportunity: 1`, every other family's count at its genuine zero/neutral
  state, `previous: null` (first season — no earlier season exists). Teams/movement/development
  data is internally consistent with that same input (asserted by a unit test: e.g. the sum of
  `movementPaths[].count` equals `supportMovementConcentration.totalMovements`).
- `buildE03RichFixture()` — `SeasonReviewViewModelInput` for a 22-player, 2-team season plus a
  second, independently-set `SeasonReviewViewModelInput` for a 20-player previous season. Teams
  (`SeasonReviewTeamSummary[]`), `MovementPathRow[]` and `SeasonReviewDevelopmentData` are
  constructed to agree with the selector input's own numbers, each checked by its own unit-test
  assertion (`season-review-fixtures.test.ts`): `trendRollup.playersWithEstablishedTrend` equals
  `positionalBreadthDevelopment.playersWithEstablishedTrend`; the sum of `movementPaths[].count`
  equals `supportMovementConcentration.totalMovements`; `movementPaths.length` equals
  `supportMovementConcentration.distinctMovementPaths`; and the sum of every team's
  `recurringPatterns.length` equals `recurringTeamPatterns.recurringPatternCount` — so a reviewer
  following "Explore evidence" from the Overview into the Teams tab sees exactly the count the
  Overview card named (XR-A02: "aggregates must reconcile to the shown filter"), caught as a real
  BLOCKING finding in independent review and fixed before this doc was written.
- Both fixtures use real `QualitativeEvidencePhase` enum values (`PRESSING`,
  `DEFENSIVE_TRANSITION`) for their `RecurringThemePhaseSummary` rows — not invented strings.

### E07 fixtures (`e07-seasonal-themes/shared/seasonal-themes-fixtures.ts`)

- `buildE07TwoWindowsFixture()` — two `TeamSeasonPattern` objects validated against the real
  shape every field in `contracts.ts`'s `teamSeasonPatternSchema` expects (though not run through
  `.parse()` directly in the fixture, since these are typed literals, not JSON payloads — the
  type system enforces the same shape at compile time). `evidenceStrength`/`trajectory` values
  are independently chosen per pattern (`ESTABLISHED`/`STRENGTHENING` and `EMERGING`/`WEAKENING`)
  to demonstrate that confidence and trajectory are genuinely separate dimensions (ADR-0156 §4),
  never collapsed into one.
- `buildE07InsufficientFixture()` — zero `TeamSeasonPattern` rows, `completedMatches: 2`. This
  mirrors what the real `buildTeamSeasonProfile()` would itself produce for a 2-match season (its
  own sufficiency gates would exclude every candidate pattern before `patterns[]` is populated) —
  the fixture does not call the real builder (which needs full match/DB-shaped sources, too heavy
  for a UI-Lab-only candidate, same precedent as E02's fixture-safe stand-in for a private
  lifecycle function) but reproduces its real, already-tested exclusion OUTCOME directly.

## Known fixture/source assumptions and limitations

- **E07 window dates are approximated, not exact.** `SeasonalWindowBreakdown` labels the recent
  window as "last N" (a count, matching `presentTacticalTheme()`'s own existing wording) and the
  earlier window as "from <firstObservedAt>" — it does not claim an exact recent-window start
  date, because the real `TeamSeasonPattern` contract does not store one (`CURRENT_STATE_AUDIT.md`
  §4). This is disclosed in the component's own rendered text ("Reads only existing
  `TeamSeasonPattern` fields") and in `EVIDENCE_PROVENANCE.md`.
- **E03's comparator assumes the previous season is independently finalised real data, not a
  "before" snapshot of the same season.** The fixture's "previous" `SeasonReviewViewModelInput` is
  a distinct, independently-set set of numbers (not derived by subtracting a delta from the
  current season), matching XR-A01's "two compatible periods" comparator type honestly — it is
  not a synthetic improvement narrative.
- Teams/movement/recurring-pattern data in both E03 fixtures is sized small enough to read at a
  glance in a screenshot review (1-2 teams, 1-2 recurring patterns) — this is a capture-legibility
  choice, not a claim about typical real-world season size.

# Gate E W3 — Data Truth and Fixtures (E03, E07)

## Remediation (2026-11-30)

A remediation pass corrected three evidence-integrity defects the independent external review
found in the original candidate (full detail: `REVIEW_RECORD.md` "Remediation review"):

1. **E07 trajectory/confidence were hand-assigned, not derived.** `seasonal-themes-fixtures.ts`
   now supplies a fixed 10-match, match-level `TeamThemeObservation[]` fixture and runs it through
   the real, unmodified `buildTacticalThemePatterns()` (`qualitative-patterns.ts`). Every
   `trajectory`/`evidenceStrength` value below is that function's real output — passing a
   hand-assigned literal through `presentPattern()` never validated it was classified correctly,
   because `presentPattern()` only presents an already-classified value.
2. **E07 window presentation conflated supporting-match counts with eligible-match totals, and
   used observation timestamps as if they were window boundaries.** `SeasonalWindowBreakdown` now
   takes an explicit `SeasonWindowBounds` (real fixture match dates, real eligible-match totals
   per window) and labels "N of M eligible matches" per window, instead of deriving a boundary
   date from `firstObservedAt`/`lastObservedAt`.
3. **E03's comparator passed raw counts across differently-sized populations.** The directional
   comparator now compares SHARES (percentages of each season's own total) via
   `compareOpportunityShares()` (`opportunity-share-comparison.ts`), expressing the change in
   percentage points, and treats a genuinely recorded zero as a valid, usable baseline rather than
   gating the whole panel on the canonical story selector's own eligibility decision.

The sections below describe the fixtures as they exist **after** this remediation.

## Determinism

No fixture uses `Date.now()` or any clock-dependent default. Every date is a fixed ISO string:

- E03: `2027-06-07T00:00:00.000Z` (default `newestObservationDate` fallback in the sparse/rich
  recurring-pattern helper), `2027-05-30T00:00:00.000Z`/`2027-05-23T00:00:00.000Z` (rich season's
  own recurring-pattern/movement dates), `2026-10-28T00:00:00.000Z` (the previous season's own
  recurring-pattern date).
- E07: ten fixed completed-match kickoff dates from `2027-02-14` to `2027-05-02`
  (`TWO_WINDOWS_MATCHES`), plus fourteen fixed `TeamThemeObservation.createdAt` timestamps in the
  same range (`TWO_WINDOWS_OBSERVATIONS`) — both are plain data, never read by any trajectory/
  confidence computation itself (the classifier only ever reasons about match-ID set membership
  in the earlier/recent window, never about a timestamp's value).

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

- `buildE07TwoWindowsFixture()` calls the real, unmodified `buildTacticalThemePatterns()`
  (`qualitative-patterns.ts`) against:
  - `TWO_WINDOWS_MATCHES` — 10 fixed completed matches, exact IDs (`match-01`…`match-10`), exact
    ascending kickoff dates `2027-02-14` → `2027-05-02`.
  - `TWO_WINDOWS_RECENT_MATCH_IDS` — the real canonical rule ("latest 4 completed matches")
    applied to those exact dates: `match-07`…`match-10`.
  - `TWO_WINDOWS_OBSERVATIONS` — 14 fixed `TeamThemeObservation` rows: 6 `PRESSING`/`WORKING`
    (2 of the 6 earlier matches, all 4 recent matches) and 8 `DEFENSIVE_TRANSITION`/`PROBLEM`
    (all 6 earlier matches, 2 of the 4 recent matches).

  The builder's own output — not a hand-assigned literal — is what the fixture exports: pressing
  classifies `STRENGTHENING`/`ESTABLISHED` (earlier rate 2/6 ≈ 0.33 → recent rate 4/4 = 1.0, a
  genuine, large material difference; 6 distinct supporting matches overall), and defensive
  transition classifies `WEAKENING`/`ESTABLISHED` (earlier rate 6/6 = 1.0 → recent rate 2/4 = 0.5,
  a genuine material difference at the classifier's own ≥0.5-absolute/≥50%-relative gate; 8
  distinct supporting matches overall). Both patterns land on `ESTABLISHED` confidence — this is
  a mathematical consequence of `STRENGTHENING`/`WEAKENING` requiring ≥2 supporting matches in
  *each* window (so ≥4 distinct matches total, which is already `classifyThemeConfidence()`'s own
  `ESTABLISHED` threshold), not a fixture choice — see `seasonal-themes-fixtures.test.ts`'s
  independent re-derivation of both values from the raw observations.
- `TWO_WINDOWS_BOUNDS` — a UI-Lab-only `SeasonWindowBounds` wrapper (not a production contract
  field) carrying the real window boundary dates and eligible-match totals computed directly from
  `TWO_WINDOWS_MATCHES`: earlier = `2027-02-14` to `2027-03-21` (6 eligible matches), recent =
  `2027-04-11` to `2027-05-02` (4 eligible matches). `SeasonalWindowBreakdown` reads this directly
  — it no longer derives a boundary from `firstObservedAt`/`lastObservedAt`.
- `buildE07InsufficientFixture()` — calls `buildTacticalThemePatterns([], 2, new Set())` (the same
  real builder, with zero observations and a 2-match season) rather than hand-constructing the
  "zero patterns" outcome; the builder's own per-phase `continue` on empty observations is what
  produces `patterns: []`, not an assertion about what it would produce.

## Known fixture/source assumptions and limitations

- **The production `TeamSeasonPattern` contract itself still has no per-window boundary-date
  field** (`CURRENT_STATE_AUDIT.md` §4) — `SeasonWindowBounds` is a UI-Lab-only wrapper carrying
  real fixture match dates alongside the canonical pattern, not a change to that contract
  (`BLOCKERS.md` BLK-E07-01). Within this wave's own fixture, the dates and eligible-match totals
  it carries are exact, not approximated, because the fixture controls the full match list.
- **E03's comparator assumes the previous season is independently finalised real data, not a
  "before" snapshot of the same season.** The fixture's "previous" `SeasonReviewViewModelInput` is
  a distinct, independently-set set of numbers (not derived by subtracting a delta from the
  current season), matching XR-A01's "two compatible periods" comparator type honestly — it is
  not a synthetic improvement narrative.
- **E03's comparator compares SHARES, not raw counts.** `compareOpportunityShares()`
  (`opportunity-share-comparison.ts`) divides each season's `playersWithoutCoreOpportunity` by its
  own `totalPlayers` before comparing — the rich fixture's 7/20 (35.0%) vs 3/22 (≈13.6%) produces a
  −21.4 percentage-point change, never the misleading raw-count difference (−4). A genuinely
  recorded zero in either season (`playersWithoutCoreOpportunity === 0`) is a valid, usable
  comparator value, and is never conflated with "the canonical story selector omitted this
  season's story" — the comparator reads the raw `OpportunityDistributionInput` facts directly,
  not the selector's own eligibility-gated `SeasonReviewStory[]` output. Covered by a dedicated
  table-driven test suite (`opportunity-share-comparison.test.ts`) exercising both zero-baseline
  cases, a missing previous season, a zero-denominator season on either side, and an identical
  season compared against itself.
- Teams/movement/recurring-pattern data in both E03 fixtures is sized small enough to read at a
  glance in a screenshot review (1-2 teams, 1-2 recurring patterns) — this is a capture-legibility
  choice, not a claim about typical real-world season size.

# Gate E — Wave 3 Current-State Audit (E03, E07)

> **Remediation note (2026-11-30):** §4/§5 below were updated after an independent external
> review found the original candidate's E07 window-boundary presentation conflated SUPPORTING
> match counts with ELIGIBLE match totals and derived dates from the wrong fields. Full detail:
> `REVIEW_RECORD.md` "Remediation review", `DATA_TRUTH_AND_FIXTURES.md`. The production-code audit
> in §1-§3 and the "Production implementation" sections are otherwise unchanged by the
> remediation — no new production code was read or audited; only this wave's own UI-Lab-only
> presentation changed.

## E03 — Season Review Overview

### Production implementation (verified by reading the actual code, not assumed from docs)

- Route: `src/app/(app)/o/[orgSlug]/season/page.tsx` (ADR-0157 slice C7, PR #765). Server
  component; auth via `requirePageActorContext()`; `?leagueSeasonId=`/`?tab=` query params; tabs
  resolved through `getSeasonReviewTabs()`/`resolveSeasonReviewTab()`
  (`src/lib/season/season-review-tabs.ts`) — Overview/Teams/Players/Development/Opportunity.
- Story selector: `buildSeasonReviewViewModel()` (`src/lib/season/season-review-view-model.ts`) —
  pure, no DB, no AI. Five fixed-order families (`OPPORTUNITY_DISTRIBUTION` →
  `SUPPORT_MOVEMENT_CONCENTRATION` → `POSITIONAL_BREADTH_DEVELOPMENT` → `RECURRING_TEAM_PATTERNS`
  → `UNRESOLVED_COACHING_THEMES`), each independently eligible (a non-zero/non-neutral input
  fact) or omitted — confirmed by its own test suite
  (`src/lib/season/__tests__/season-review-view-model.test.ts`): empty input → zero stories; full
  input → all five in fixed order; partial input → exactly the eligible subset.
- Data assembly: `getSeasonReviewData()` (`src/lib/season/get-season-review-data.ts`) composes
  `getSeasonPlayerRoundMatrix()`/`getSeasonFairnessWarnings()`/`getMovementPathSummary()`
  (`src/lib/selection/get-season-overview.ts`), `getSeasonTrendRollup()`
  (`src/lib/season/get-season-trend-rollup.ts`, ADR-0155 persisted trends batched across the
  whole squad, never one query per player), `computeRecurringThemePhaseSummaries()`
  (`src/lib/evidence/recurring-theme-facts.ts`, extracted unchanged from
  `weekly-team-review.ts`), and `getDevelopmentCycleReviewAdvisorViewModel()` (ADR-0156 cycle
  review). It never recomputes a domain fact a second time.
- Presentation: `SeasonReviewOverview`/`SeasonReviewTeams`/`SeasonReviewDevelopment`
  (`season-review-overview.tsx`/`season-review-teams.tsx`/`season-review-development.tsx`) are
  **pure, prop-driven, DB-free** React components — no self-fetch, no auth coupling. This is a
  material difference from Gate B/D's Match Details/Player Detail precedent (which needed a
  fixture-safe mount to stand in for a self-fetching private function); Season Review's own
  components need no such seam and are imported directly, unmodified, into this wave's UI Lab
  routes.

### 1. Requirements already implemented in production

- Fixed semantic family order, never an opaque ranking score (XR-A04 "editorial selection").
- Empty-family omission — a zero/neutral count never produces a padded story.
- Four-field story shape: title, evidence statement, coverage note, optional `SIMPLE_SPLIT`
  supporting visual, `Explore evidence` deep link into a real local tab with the league season
  preserved.
- `09_SEASON_REVIEW.md`'s "no strongest/weakest ranking" rule — enforced by
  `season-review-view-model.test.ts`'s own banned-ranking-term test and literally true of every
  sentence builder in the file.
- Deterministic-only input: `SeasonReviewViewModelInput` carries no AI-sourced field at all, so an
  AI outage cannot affect Overview story selection (test: "deterministic stories are built from
  zero AI-dependent input").

### 2. Requirements implemented but not convincingly demonstrated

- Nothing here — Overview's own eligibility/ordering/omission behaviour is fully exercised by its
  existing unit tests, independent of any visual capture. This wave's fixtures exercise the same
  real function against richer/sparser inputs for the first time via a reviewable UI, which is a
  demonstration gap (no prior UI Lab Season Review scenario existed), not a code-correctness gap.

### 3. Presentation gaps (XR-A01 / XR-A02 vs the real Overview card)

- **`supportingVisual.kind: "SIMPLE_SPLIT"` renders as two plain numbers side by side**
  (`season-review-overview.tsx` lines ~31-39: a `flex flex-wrap gap-5` of raw `<span>` values),
  never through one of the seven ADR-0124/ADR-0125 evidence-visualization primitives
  (`DistributionBar`/`PeriodBars`/`DeltaMetric`/etc., `src/components/viz/`). XR-A02 asks for a
  distribution that shows eligible denominator and scope — the real story's own
  `OPPORTUNITY_DISTRIBUTION` family already carries exactly that (`totalPlayers` split into
  "With"/"Without core opportunity", a true two-part distribution over a real denominator) but
  the real card never renders it as a distribution visual.
- **No season-over-season comparator anywhere.** `buildSeasonReviewViewModel()` takes exactly one
  `SeasonReviewViewModelInput` (one league season); there is no second input, no delta, no
  baseline. XR-A01 explicitly requires "comparison over time and meaningful baselines" and lists
  "two compatible periods" as a valid comparator type — production has never built this for
  Season Review.

### 4. Data or evidence gaps

- None found in the underlying evidence owners themselves. `SeasonReviewViewModelInput`'s five
  family inputs are all already-computed, already-tested, already-batched facts; nothing needed
  for a valid E03 comparator is missing from the domain layer — a second league season's own real
  `SeasonReviewViewModelInput` (produced by the same real `getSeasonReviewData()` call against a
  different `leagueSeasonId`) is already a complete, valid comparator input. The gap is purely in
  presentation (§3), not in data availability.

### 5. Directional capabilities needed only in UI Lab

- A distribution/comparator layer below the real Overview, composed from the real
  `SeasonReviewStory[]` output of the real selector run twice (current season, previous season) —
  see `EVIDENCE_PROVENANCE.md` and `src/app/dev/ui-lab/gate-e/e03-season-review/shared/
  season-review-comparator-panel.tsx`'s own header comment. This is additive presentation using
  existing primitives on existing data, not a new domain calculation.

### 6. Capabilities that cannot be represented without further authorisation

- Adding `DistributionBar`/`DeltaMetric` to the real, shipped `season-review-overview.tsx` itself
  is a production shared-component change, out of this UI-Lab-only wave's authorised scope (§12
  of the mission brief). The directional panel above demonstrates the improvement without
  touching that file.
- Players/Opportunity tabs are deliberately out of this wave's candidate routes (see
  `WAVE_SCOPE.md`) — the register row's own acceptance question is scoped to Overview/stories, and
  reusing `OpportunityMatrixClient`/`OpportunityQualityClient`/etc. (which self-fetch via Server
  Actions, per `season-review-opportunity.tsx`'s own header comment) would need the same kind of
  fixture-safe seam Gate B/D already built for other self-fetching components — a real but
  separate, unauthorised scope expansion for a wave whose register acceptance question does not
  require it.

## E07 — Season review / Assistant Coach seasonal themes

### Production implementation

- **Team Season Profile** (ADR-0156): `src/lib/team-season-profile/contracts.ts` defines the real
  `TeamSeasonPattern` contract — `evidenceStrength: ConfidenceLevel` (`INSUFFICIENT | EMERGING |
  ESTABLISHED`, re-exported from `src/lib/evidence/combination-topology.ts`, one repository-wide
  sufficiency vocabulary), `trajectory: TeamSeasonPatternTrajectory` (`NEW | PERSISTENT |
  STRENGTHENING | WEAKENING | MIXED | DORMANT`), `sample: { matches, recentMatches?, ... }`,
  `firstObservedAt`/`lastObservedAt`/`approximateTiming`.
- `classifyRateTrajectory()`/`classifyThemeTrajectory()`
  (`src/lib/team-season-profile/trajectory.ts`) already classify an explicit **earlier-vs-recent**
  comparison via `isMaterialRateDifference()` (`rate-comparison.ts`, a transparent effect-size
  gate: both windows need ≥2 events, ≥50% relative and ≥0.5/hour absolute difference to count as
  material) — this **is** the real "two time windows" engine the register row's owner ref names.
  `INSUFFICIENT`-confidence candidates are excluded from `patterns[]` entirely before they ever
  reach presentation (`getTeamSeasonProfile()`/`buildTeamSeasonProfile()`), so "insufficient
  sample" already has a real, enforced meaning: the pattern simply does not appear.
- `presentPattern()`/`trajectoryLabel()`/`confidenceLabel()` (`presentation.ts`) are the real,
  pure, DB-free presentation functions `TeamPatternsTab`/`TeamSeasonPatternSummary` already call —
  production renders a pattern's title, evidence sentence, sample line, confidence label and
  trajectory label from exactly these.
- `TeamPatternsTab` (`src/components/team/team-patterns-tab.tsx`) and `TeamSeasonPatternSummary`
  (`team-season-pattern-summary.tsx`) are real, shipped, pure presentational components (consumed
  today by `src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx` via `team-detail.tsx`), already
  handling the honest empty/insufficient state: "Season patterns will appear as completed-match
  evidence builds" when `completedMatches > 0` but no family has a surfaceable pattern.
- `computeRecurringThemePhaseSummaries()` (`src/lib/evidence/recurring-theme-facts.ts`) is a
  second, distinct deterministic owner (qualitative WORKING/PROBLEM phase observations across
  matches, `minMatchCount` gate) already reused unchanged by Season Review's own Teams tab
  (`get-season-review-data.ts`) — named in the register's owner refs ("recurring theme facts") and
  confirmed present, not duplicated anywhere by this wave.
- Development-cycle review (ADR-0156, `getDevelopmentCycleReviewAdvisorViewModel()`) is the third
  named owner ref ("cycle review") — already reused unchanged by Season Review's Development tab;
  this wave does not touch it (E07's two candidates focus on the tactical-theme family, where the
  earlier/recent trajectory machinery lives).

### 1. Requirements already implemented in production

- A real earlier-vs-recent trajectory classification per pattern, with a real, non-trivial
  sufficiency gate (`INSUFFICIENT` excluded upstream, never shown as a fabricated trend).
- Deterministic, AI-free rendering: `presentPattern()`/`TeamPatternsTab` make zero AI calls; no
  AI connection or provider quota is needed to render any state.
- Honest insufficient-sample empty state with the real completed-match count named in text.
- Confidence (`Established pattern`/`Emerging pattern`) and trajectory (`Stronger recently`/`Less
  evident recently`/etc.) labels are already deterministic, already correctly worded as
  correlational, never causal.

### 2. Requirements implemented but not convincingly demonstrated

- The trajectory label is the real engine's CONCLUSION of an earlier-vs-recent comparison, but no
  existing production surface (`TeamPatternsTab`, `TeamSeasonPatternSummary`) has ever rendered a
  Season Review UI Lab scenario exercising a `STRENGTHENING`/`WEAKENING` pattern side-by-side with
  a genuinely `INSUFFICIENT` one — this wave is the first to demonstrate both states together
  under one register row.

### 3. Presentation gaps

- **No per-window observation counts are shown anywhere in production.** `TeamPatternsTab`/
  `TeamSeasonPatternSummary` show the trajectory's conclusion (a label) and one overall
  `sampleLine`, never the two windows' own counts side by side. The register's acceptance
  question explicitly asks for "two time windows" to be shown, not merely implied by a label — a
  real, disclosable, additive gap.
- `pattern.sample.recentMatches` (an optional field already on the real `TeamSeasonPattern`
  contract, already read once by `presentTacticalTheme()`'s own "including N of the last 4"
  clause) is the only field production partially surfaces from this split; the "earlier" window's
  own count is never shown at all today.

### 4. Data or evidence gaps

- None for the two-window comparison itself: `sample.matches`, `sample.recentMatches` are already
  on the real contract and already populated by the real builder. No new field or domain
  calculation is required to show both windows' SUPPORTING counts.
- Window **start/end calendar boundaries and eligible-match totals** are not stored per-window on
  `TeamSeasonPattern` at all — only `firstObservedAt`/`lastObservedAt` (the pattern's own overall
  observation span, not a window boundary) and `sample.recentMatches` (a supporting-match count,
  not a date or an eligible-match total) exist. This wave's remediation (2026-11-30) resolved this
  gap entirely within UI-Lab-only code — not by approximating from `firstObservedAt`/
  `lastObservedAt` (the original candidate's defect) but by having the UI-Lab fixture itself carry
  the real match-level dates and deriving exact window boundaries and eligible totals directly
  from them (`SeasonWindowBounds`, `seasonal-themes-fixtures.ts`). The production contract still
  has no equivalent field — see `BLOCKERS.md` BLK-E07-01.

### 5. Directional capabilities needed only in UI Lab

- `SeasonalWindowBreakdown` (`src/app/dev/ui-lab/gate-e/e07-seasonal-themes/shared/
  seasonal-window-breakdown.tsx`): reads the real pattern's `sample.matches`/`sample.recentMatches`
  (SUPPORTING counts; "earlier" is still the same legitimate `sample.matches - sample.recentMatches`
  subtraction `presentTacticalTheme()`'s own "of the last 4" clause already implies) alongside a
  separate `SeasonWindowBounds` argument (real fixture dates, real ELIGIBLE-match totals per
  window), and renders both windows through the real `PeriodBars` primitive, explicitly labelling
  each count "N of M eligible matches" so the two numbers are never confused. No second
  recurring-theme or trajectory algorithm.

### 6. Capabilities that cannot be represented without further authorisation

- Adding this per-window breakdown to the real, shipped `TeamPatternsTab`/
  `TeamSeasonPatternSummary` is a production shared-component change, out of scope for this wave.
- Storing an exact per-window start/end date on `TeamSeasonPattern` would be an ADR-0156 contract
  change (Evidence-engine change) — explicitly not allowed without separate authorisation (§12).
  This wave's directional breakdown works within the existing contract's precision instead.

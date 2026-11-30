# Gate E — Wave 3 Evidence Provenance (E03, E07)

For every displayed story/theme: source owner, underlying record type, aggregation/selector,
sample definition, comparator definition, coverage limitation, drill-down destination, and
whether the statement is deterministic or AI-sourced.

## E03 — Season Review Overview stories

| Family | Source owner | Record type | Sample/denominator | Comparator | Coverage limitation | Drill-down | Deterministic/AI |
|---|---|---|---|---|---|---|---|
| Opportunity distribution | `buildOpportunityDistributionStory()` (`season-review-view-model.ts`), fed by `getSeasonPlayerRoundMatrix()` (`get-season-overview.ts`) | Finalised selection rows | `totalPlayers` (eligible denominator) split into with/without core opportunity | Directional only (this wave): same real selector run against a second real league season's input — a valid "two compatible periods" comparator (XR-A01) | Finalised selections only (`includeDrafts=false`) — a draft-only season shows nothing here, never zero-as-negative | Opportunity tab (out of this wave's routes — disclosed) | Deterministic |
| Support/movement concentration | `buildSupportMovementConcentrationStory()`, fed by `getSeasonFairnessWarnings()`/`getMovementPathSummary()` | `MovementLedger` rows, fairness-rule hits | Count of players with a disproportionate share, out of all finalised movements | None in production or this wave | Finalised movements only | Teams tab | Deterministic |
| Positional breadth/development | `buildPositionalBreadthDevelopmentStory()`, fed by `getSeasonTrendRollup()` | Persisted `DerivedTrend` (ADR-0155) + `DerivedMeasurement.eligible` rows | Players with an established (≥6-match) trend vs an emerging (1-5 match) signal, out of all players considered | None | A trend absent from `DerivedTrend` is "not yet established", never implied as "no development" | Development tab | Deterministic |
| Recurring tactical/team patterns | `buildRecurringTeamPatternsStory()`, fed per-team by `computeRecurringThemePhaseSummaries()` (`recurring-theme-facts.ts`) over `findRecentLockedMatches()`/`getQualitativeEvidenceForMatches()` | Deduplicated qualitative WORKING/PROBLEM observations, locked matches only | ≥2 matches sharing the same phase+polarity (the function's own `minMatchCount`), within a 42-day/8-match window | None | Locked matches only, 42-day/8-match window — an older observation outside that window is not counted, never shown as "resolved" | Teams tab | Deterministic |
| Unresolved coaching themes | `buildUnresolvedCoachingThemesStory()`, fed by `db.developmentThread` (`status: ACTIVE`) | `DevelopmentThread` rows | Count of currently-active threads, grouped by category | None | A thread already resolved/completed is excluded, never counted as "no theme" | Development tab | Deterministic |
| Directional comparator panel (E03 only, UI-Lab-only) | `SeasonReviewComparatorPanel` — composes the SAME `SeasonReviewStory[]` the real selector already produced for the current and (when available) a previous `SeasonReviewViewModelInput` | Same as Opportunity distribution, twice | Same denominator, two seasons | Real two-period comparator via `DeltaMetric` | Only renders when both the current story and a comparable previous story exist — states "no comparator" explicitly otherwise, never fabricates a baseline | Same as Opportunity distribution | Deterministic, directional (not production) |

Development tab's two AI-labelled sections (`unresolvedNextFocus` from `AiAdvisorInsight` rows
with `analysisRole: NEXT_FOCUS`, and `developmentCycleReviews` from ADR-0156's cycle-review
advisor) are reused unchanged by the real `SeasonReviewDevelopment` component and remain visually
distinct ("Assistant Coach hypothesis" labelled `Surface variant="info"` sections) — this wave did
not add or alter either.

## E07 — Seasonal team themes

| Element | Source owner | Record type | Sample/window definition | Comparator | Coverage limitation | Drill-down | Deterministic/AI |
|---|---|---|---|---|---|---|---|
| Theme pattern (title, evidence sentence, sample line) | `presentPattern()` → `presentTacticalTheme()` (`team-season-profile/presentation.ts`) | Real `TeamSeasonPattern` (`family: TACTICAL_THEME`), produced by `buildTeamSeasonProfile()` from qualitative observations | `sample.matches` (total matches with relevant observations), `sample.recentMatches` (last-4-match subset, optional) | None in production | `evidenceStrength: INSUFFICIENT` patterns are excluded before `patterns[]` is populated — never shown as a weak/negative pattern | Team Detail's Patterns tab (production; not reachable from this UI-Lab-only candidate) | Deterministic |
| Trajectory label | `trajectoryLabel()` (`presentation.ts`), reading `pattern.trajectory` | `classifyRateTrajectory()`/`classifyThemeTrajectory()` (`trajectory.ts`), via `isMaterialRateDifference()` (`rate-comparison.ts`) | Earlier window = everything outside the last-4-match recent window; recent window = last 4 matches (`RECENT_WINDOW_MATCHES`, `load-profile-sources.ts`) | Real earlier-vs-recent comparison, ≥2 events/window and ≥50%/≥0.5-per-hour material-difference gate | A window with <2 events never produces a forced trend (`MIXED`/`PERSISTENT` fallback, never fabricated) | n/a (label only) | Deterministic |
| Confidence label | `confidenceLabel()` (`presentation.ts`), reading `pattern.evidenceStrength` | `ConfidenceLevel` (`INSUFFICIENT \| EMERGING \| ESTABLISHED`, shared repo-wide vocabulary) | n/a | n/a | `INSUFFICIENT` never reaches this function — already excluded upstream | n/a | Deterministic |
| Directional two-window breakdown (UI-Lab-only) | `SeasonalWindowBreakdown` — reads `pattern.sample.matches`/`sample.recentMatches`/`firstObservedAt`/`lastObservedAt`/`trajectory`/`evidenceStrength` only | Same `TeamSeasonPattern` as above | Earlier = `sample.matches - sample.recentMatches`; recent = `sample.recentMatches` | Visualises the same real trajectory comparison as a `PeriodBars` bar pair, no new math | Window **dates** are approximated from `lastObservedAt`/`firstObservedAt`, not a stored per-window boundary (`CURRENT_STATE_AUDIT.md` §4) — labelled "from <firstObservedAt>" rather than claimed as an exact recent-window start date | n/a | Deterministic, directional (not production) |
| Insufficient-sample state | `TeamPatternsTab`'s own empty-state branch (`completedMatches > 0 && !hasAnyPattern`) | n/a (absence of any surfaceable `TeamSeasonPattern`) | Real `completedMatches` count shown in text | None — explicitly states no comparison is possible | n/a | n/a | Deterministic (real production empty state, unmodified) |

No element in either E03 or E07 is AI-sourced in this wave's candidate routes — every rendered
sentence, number, label and visual traces to a deterministic function already shipped in
production, run against typed fixture data. The only non-production code is the two directional
UI-Lab-only panels (comparator panel, window breakdown), both explicitly labelled "Directional —
UI Lab only" in their own rendered output and both documented above as composing, not
recalculating, canonical data.

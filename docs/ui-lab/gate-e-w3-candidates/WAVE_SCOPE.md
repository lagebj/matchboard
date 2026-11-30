# Gate E — Wave 3 Scope (E03, E07)

## Selection

The mission brief explicitly names E03 and E07 as this wave's scope ("Scope: Official Gate E
register rows E03 and E07... Do not implement E04, E05, E06, or E08"), grouping them because they
share the Season Review surface and evidence-presentation responsibility (both read Season
Review's own local-tab context; E07 specifically extends the Development tab's evidence). This
departs from the strict "earliest unaccepted row only" rule W1/W2 applied (E01 then E02) only
because the mission brief itself authorises the pairing — not a scope decision made unilaterally
here.

## Exact acceptance criteria

### E03 (register row + XR-A01/A02/A04/V01)

1. The real `buildSeasonReviewViewModel()` emits 3-5 stories when evidence is rich, fewer when it
   is sparse, and never a fabricated minimum (XR-A04).
2. Each displayed story has a readable primary fact, a real sample/coverage disclosure, and
   (where a valid comparator exists) a real two-period comparison, not a generic trend arrow
   (XR-A01).
3. The opportunity-distribution family's real two-part split renders as an actual distribution
   visual with its eligible denominator visible, not two bare numbers (XR-A02).
4. `Explore evidence` reaches a real local tab with the active league season preserved (XR-A04
   "allow source and numerical drilldowns without losing selected context").
5. A side-by-side sparse/rich comparison identifies at least one concrete improvement over the
   current production Overview card (XR-V01) — see `VISUAL_VS_CURRENT.md`.
6. Required states: sparse and rich samples. Required captures: desktop dark + mobile light.

### E07 (register row)

1. At least two distinct, explicitly bounded time windows are shown for a qualifying theme, with
   each window's own observation count visible (not only a trajectory label).
2. A genuinely insufficient sample produces no invented trend, no unsupported percentage, and a
   clear explanation of the evidence gap.
3. Deterministic evidence (trajectory/confidence) and any AI-sourced interpretation remain
   visually distinguishable — no AI call is made or required to render either state.
4. Required states: ≥2 time windows vs insufficient sample. Required captures: desktop + mobile.

## Candidate states

| Candidate | Official row | State |
|---|---|---|
| `GATE-E-W3-E03-SPARSE` | E03 | Sparse season evidence |
| `GATE-E-W3-E03-RICH` | E03 | Rich season evidence |
| `GATE-E-W3-E07-TWO-WINDOWS` | E07 | Supported seasonal theme comparison |
| `GATE-E-W3-E07-INSUFFICIENT` | E07 | Insufficient sample for comparison |

E03 and E07 are independent acceptance criteria sharing one Season Review review boundary (per
the mission brief's own instruction, "Do not mark E07 complete merely because E03 displays a
recurring-pattern story"). Each candidate's test suite (component + e2e) asserts only its own
row's acceptance criteria.

## Reused / new

- **Reused unmodified**: `buildSeasonReviewViewModel()`, `SeasonReviewOverview`,
  `SeasonReviewTeams`, `SeasonReviewDevelopment`, `getSeasonReviewTabs()`/
  `resolveSeasonReviewTab()`, `TabRail`, `TouchlinePageHeader`, `AppearanceControl`, `Surface`
  (E03); `presentPattern()`, `trajectoryLabel()`, `confidenceLabel()`, `TeamPatternsTab`,
  `OrgSlugProvider` (E07); the real `DistributionBar`, `DeltaMetric`, `PeriodBars` evidence
  primitives (both).
- **New, UI-Lab-only**: typed fixture builders for both rows
  (`season-review-fixtures.ts`/`seasonal-themes-fixtures.ts`); two directional presentation
  panels (`SeasonReviewComparatorPanel`, `SeasonalWindowBreakdown`), each explicitly labelled
  "Directional — UI Lab only" in their own rendered output; four candidate routes plus two index
  pages.

## Deferred

| ID | Reason |
|---|---|
| E04 | Opponent Detail — different surface, excluded by the mission brief. |
| E05 | Team Detail — different surface, excluded by the mission brief. |
| E06 | Settings/rules — administrative surface, excluded by the mission brief. |
| E08 | Structured squad proposal (Assistant Coach, XR-P02) — excluded by the mission brief. |
| Players tab (E03) | Register row's acceptance question is scoped to Overview/stories; the matrix move was already shipped in production by PR #765 and is not re-demonstrated here. |
| Opportunity tab (E03) | Its own client components (`OpportunityMatrixClient`/etc.) self-fetch via Server Actions — reusing them would need a new fixture-safe seam, a real but separate scope expansion the register row's own acceptance question does not require. |

## What this wave does not prove

It does not change or verify production `/season`, `TeamPatternsTab`'s production page
(`/o/{orgSlug}/teams/{teamId}`), or any Team Season Profile domain calculation. It does not add a
per-window start/end date to the real `TeamSeasonPattern` contract (ADR-0156) — the directional
window breakdown approximates window boundaries from existing fields only (`CURRENT_STATE_AUDIT.md`
§4, `DATA_TRUTH_AND_FIXTURES.md`). It does not demonstrate a cross-route Today/League → Season
Review journey end-to-end (XR-V02 is not in this row's acceptance criteria).

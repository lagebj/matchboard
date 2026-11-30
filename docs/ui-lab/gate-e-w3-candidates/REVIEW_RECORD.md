# Gate E W3 — Independent Review Record (E03, E07)

One independent review pass, performed by a fresh agent with no prior context of this
implementation, against the official E03/E07 acceptance requirements and the full XR-A01/A02/A04/
V01 normative text. The reviewer inspected source code, fixtures, tests, `git diff main --stat`,
and ran the actual quality-gate commands directly — not the implementer's summary.

## Findings

### BLOCKING — fixed

**E03-RICH fixture: Overview numbers did not reconcile with the Teams-tab drilldown (XR-A02
"aggregates must reconcile to the shown filter").**

- `current.supportMovementConcentration.distinctMovementPaths` was `5`, but `fixture.movementPaths`
  contained only 2 rows — "Explore evidence" from the Overview's "5 movement paths" claim landed
  on a Teams tab showing 2.
- `current.recurringTeamPatterns.recurringPatternCount` was `3`, but the two teams' own
  `recurringPatterns` arrays totalled only 2 rows.
- `DATA_TRUTH_AND_FIXTURES.md` claimed full internal consistency without the unit test actually
  asserting these two counts.

**Outcome: fixed.** `distinctMovementPaths` corrected to `2` and `recurringPatternCount` corrected
to `2` in `season-review-fixtures.ts`, matching the real arrays exactly. Two new reconciliation
assertions added to `season-review-fixtures.test.ts`
("the Overview's movement-path and recurring-pattern counts reconcile exactly with the Teams-tab
drilldown arrays") so a future regression here fails a test, not just a visual review.
`DATA_TRUTH_AND_FIXTURES.md` updated to name the exact assertions rather than claim consistency
generally.

### MAJOR — fixed

**`CHANGED_FILES.md` listed `REVIEW_RECORD.md` as a new file before it existed.**

**Outcome: fixed.** This file.

### MINOR — disclosed, no action required

**`two-windows/page.tsx`'s fixture puts the same pressing pattern in both `strongest` and
`themes`, so `TeamPatternsTab` renders it twice (once per section).** The reviewer confirmed this
mirrors real production `TeamPatternsTab` behaviour when `strongest` and a family overlap — not a
wave-introduced defect. No fix applied; noted here per the reviewer's own disposition.

## What the review confirmed as correct (not re-litigated)

- Scope: `git diff main --stat` showed only the three claimed modified files
  (`e2e/ui-lab-gate-e.spec.ts`, `scripts/ui-lab-visual-review.mjs`,
  `src/app/dev/ui-lab/gate-e/page.tsx`) plus new files entirely under
  `src/app/dev/ui-lab/gate-e/{e03-season-review,e07-seasonal-themes}/**` and
  `docs/ui-lab/gate-e-w3-candidates/**`. No production route/component/domain file touched.
- Production reuse is real, not reimplemented: `buildSeasonReviewViewModel()`,
  `SeasonReviewOverview`/`Teams`/`Development`, `getSeasonReviewTabs()`/`resolveSeasonReviewTab()`,
  `presentPattern()`/`trajectoryLabel()`/`confidenceLabel()`, `TeamPatternsTab` are all imported
  directly and unmodified.
- E03-SPARSE: exactly 2 eligible stories, verified against the real selector's own eligibility
  logic.
- E03-RICH: all 5 families render in fixed order; the comparator panel correctly shows "no
  comparator" when unavailable and a real `DeltaMetric`/`DistributionBar` when available; the
  opportunity split's own parts sum correctly (19+3=22, 13+7=20).
- E07: both `TeamSeasonPattern` fixtures are valid against `teamSeasonPatternSchema` (checked
  field-by-field); `INSUFFICIENT` never reaches the fixture; `TeamPatternsTab`'s exact empty-state
  branch (`completedMatches > 0 && !hasAnyPattern`) is genuinely triggered;
  `SeasonalWindowBreakdown` does nothing but `sample.matches - sample.recentMatches` — no second
  algorithm.
- AI distinguishability: `SeasonReviewDevelopment`'s "Assistant Coach hypothesis" sections are
  visually distinct; E07 has no AI content at all (correctly disclosed, not assumed).
- Directional labelling: both new panels render "Directional — UI Lab only" in every instance,
  asserted by both component and e2e tests.
- Interactions: E03 tab navigation (direct URL, Back, unknown-tab fallback) and E07's "no Server
  Action/AI call" are genuinely tested, not smoke-only.
- Quality gates all passed as run by the reviewer independently: `tsc --noEmit`, `eslint` on both
  new directories, `vitest run` (2 files / 9 tests) and `vitest run --config
  vitest.config.components.ts` (4 files / 16 tests) on both new directories.
- `candidate_manifest.json` is valid JSON; its 4 `candidates` entries match the 4 routes/pages on
  disk; `baseCommitSha` matches `main` HEAD exactly; issue #856 (cited in `BLOCKERS.md`) is real
  and open.
- `scripts/ui-lab-visual-review.mjs`'s 4 new scenario slugs/routes map 1:1 to existing `page.tsx`
  files.

## Final disposition (original implementation)

0 unresolved BLOCKING, 0 unresolved MAJOR, 1 disclosed MINOR (no action). Re-ran the full
validation suite after applying the two fixes above (see `CHANGED_FILES.md`/PR description for
exact commands and results) — ready for owner visual review.

---

## Remediation review (2026-11-30)

A second independent external review of the merged (pre-remediation) candidate found three
further evidence-integrity defects the first review did not catch — all in E03/E07's own
fixture-construction logic, not in the production code either wave audited. This section is
appended after the original review above; nothing above was edited or retracted.

### BLOCKING — fixed

**E07-R1: `seasonal-themes-fixtures.ts` assigned `trajectory`/`evidenceStrength` literals directly
on hand-built `TeamSeasonPattern` objects, instead of deriving them from the real classifier.**
Passing a fixed literal through `presentPattern()` only proves the presentation layer renders
whatever value it is given — it never proves the value itself was classified correctly. The
original fixture's numbers (pressing: 4 of 6 earlier / 4 of 4 recent, assigned `STRENGTHENING`;
defensive transition: 1 of 6 earlier / 4 of 4 recent, assigned `WEAKENING`/`EMERGING`) do not
survive the real `classifyRateTrajectory()`/`classifyThemeConfidence()` gates: the pressing split
does not clear the material-difference threshold (canonical: `PERSISTENT`), and the defensive-
transition split has too little earlier-window support for a trend at all (canonical: `NEW`), with
5 total distinct matches landing on `ESTABLISHED`, not `EMERGING`.

**Outcome: fixed.** The fixture now supplies a fixed 10-match, match-level `TeamThemeObservation[]`
fixture and calls the real `buildTacticalThemePatterns()` directly. The new numbers (pressing: 2
of 6 earlier / 4 of 4 recent; defensive transition: 6 of 6 earlier / 2 of 4 recent) were chosen
specifically because they DO clear the classifier's own gates with margin, producing a genuine
`STRENGTHENING` and a genuine `WEAKENING`, both `ESTABLISHED` (a mathematical consequence of both
trajectories requiring ≥2 supporting matches in each window, not a fixture choice).
`seasonal-themes-fixtures.test.ts` now independently re-derives both values from the raw
observations via `classifyThemeTrajectory()`/`classifyThemeConfidence()` directly, so a future
regression that reintroduces an unsupported assignment fails a test, not just a visual review.

### MAJOR — fixed

**E07-R2: the directional window breakdown conflated a pattern's own SUPPORTING-match count with
the window's total ELIGIBLE-match count, and derived a "window start date" from
`firstObservedAt`/`lastObservedAt` (observation-creation timestamps, not window boundaries).**

**Outcome: fixed.** `SeasonalWindowBreakdown` now takes an explicit `SeasonWindowBounds` argument
— a UI-Lab-only wrapper (not a production contract change) carrying the real fixture match dates
and eligible-match totals per window, computed directly from the same fixed 10-match list the
observations reference. Each window is now labelled "N of M eligible matches", with N (supporting)
and M (eligible) always visibly distinct.

**E03-R1: the directional comparator passed raw `playersWithoutCoreOpportunity` counts from two
differently-sized seasons straight into `DeltaMetric`, and only rendered when the canonical story
selector happened to find the current season's story eligible — conflating "the selector omitted
a display story" with "the underlying fact is unavailable".**

**Outcome: fixed.** `SeasonReviewComparatorPanel` now reads the raw `OpportunityDistributionInput`
facts directly (bypassing the selector's own eligibility gate) and calls the new
`compareOpportunityShares()` to compare denominator-normalised SHARES, expressed in percentage
points (the rich fixture's 7/20 vs 3/22 now correctly shows −21.4 pp, not a raw-count delta of
−4). A genuinely recorded zero in either season is treated as a valid, usable baseline.
`opportunity-share-comparison.test.ts` covers both zero-baseline directions, a missing previous
season, a zero denominator on either side, and an identical-season comparison.

### What this review confirmed as correct (not re-litigated)

- Scope remained UI-Lab-only: `git diff main --stat` after remediation still shows only
  `src/app/dev/ui-lab/gate-e/{e03-season-review,e07-seasonal-themes}/**`, their tests,
  `docs/ui-lab/gate-e-w3-candidates/**`, and `e2e/ui-lab-gate-e.spec.ts` — no production file.
- The original review's own findings (reconciliation fix, `REVIEW_RECORD.md` entry) remain valid
  and were not reopened.
- `buildSeasonReviewViewModel()` (the production story selector) was not modified — the
  comparator fix changed only which inputs a UI-Lab-only component reads, not the selector itself.
- `quality gates`: `npx tsc --noEmit` (clean), `eslint` on all changed files (clean), `npx vitest
  run` + `npx vitest run --config vitest.config.components.ts` scoped to both candidate
  directories (24 node tests / 16 component tests, all passing), and a full `npm test` run across
  the whole repository (638 + 210 test files, 6912 + 1311 tests, all passing — no regression in
  any other suite).

### Final disposition (remediation)

0 unresolved BLOCKING, 0 unresolved MAJOR, 0 unresolved MINOR. Ready for owner visual review.

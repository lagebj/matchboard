# Gate E W3 — Visual vs Current (XR-V01 review record)

Per `13_DISTINCTIVE_EXPERIENCE_REQUIREMENTS.md` XR-V01: "Capture a reproducible current-state
baseline and proposed fixture-backed golden for the same meaningful task/data... Maintain a
review record stating (1) primary coach question, (2) current-state deficiency, (3) proposed
difference, (4) user-impact proof, (5) accepted trade-offs."

## E03 — baseline capability

Production's real `/season` route requires authentication and a real `LeagueSeason`/selection
history (`requirePageActorContext()`, `db.leagueSeason.findMany()`). This UI Lab candidate cannot
screenshot the live authenticated route, matching the same `NO_BASELINE_CAPABILITY` disposition
Gate E W1/W2 already recorded for League/Events. The "current-state baseline" below is described
directly from the real component source (`season-review-overview.tsx`), the same way W1/W2
described their own baseline.

1. **Primary coach question**: "What happened across this season, what does the evidence
   support, and where should I look more closely?"
2. **Current-state deficiency**: the real `SeasonReviewOverview` already answers the *selection*
   half of this question correctly (3-5 honest stories, fixed order, no padding) but its
   `supportingVisual` renders as two bare numbers rather than a labelled distribution, and it
   never shows a season-over-season comparator at all — so a coach cannot tell, from the Overview
   alone, whether "3 of 22 players without core opportunity" is an improvement, a regression, or
   unprecedented.
3. **Proposed difference**: this candidate's directional comparator panel renders the SAME real
   story data through a real `DistributionBar` (showing the eligible denominator split visually,
   not just two numbers) and, when a comparable previous season exists, a real `DeltaMetric`
   against it (XR-A01's "two compatible periods"). The sparse state additionally demonstrates the
   honest "no earlier season" case, so the improvement is not only visible when data is generous.
4. **User-impact proof**: `GATE-E-W3-E03-RICH`'s comparator panel lets a reviewer answer "is this
   season's opportunity distribution better, worse, or about the same as last season?" directly
   from the Overview, without opening a second tab or a second route — a question the current
   production Overview cannot answer at all.
5. **Accepted trade-offs**: the comparator panel is UI-Lab-only and explicitly labelled
   directional; it is not proposed as an immediate production change in this PR (that would be a
   shared-component change requiring separate authorisation, `CURRENT_STATE_AUDIT.md` §6). The
   sparse state's 2-story Overview is deliberately small, trading "looks generously populated" for
   "never pads evidence that doesn't exist."

## E07 — baseline capability

Production's real Team Season Profile presentation (`TeamPatternsTab`) is reachable at
`/o/{orgSlug}/teams/{teamId}` behind the same authentication boundary — `NO_BASELINE_CAPABILITY`
for a rendered screenshot comparison, same reasoning as above. Described from
`team-patterns-tab.tsx`/`presentation.ts` directly.

1. **Primary coach question**: "Which team themes recur across the season, what changed between
   an earlier and a recent period, and how reliable is that conclusion?"
2. **Current-state deficiency**: production already classifies and labels the earlier-vs-recent
   comparison correctly (`trajectoryLabel()`), but only ever shows the CONCLUSION — a coach sees
   "Stronger recently" without seeing how many matches supported the earlier read versus the
   recent one, so the comparison's own credibility is not independently inspectable.
3. **Proposed difference**: this candidate's directional window breakdown shows both windows'
   own match counts side by side (a real `PeriodBars` bar pair), next to the same real trajectory
   and confidence labels — the conclusion and its own supporting counts are both visible at once.
4. **User-impact proof**: `GATE-E-W3-E07-TWO-WINDOWS` lets a reviewer verify, from the same
   screen, that "Stronger recently" for the pressing pattern is backed by 2 of 6 eligible earlier
   matches versus 4 of 4 eligible recent matches (not, say, an unsupported or borderline split) —
   a sanity check production's current label alone does not support. `GATE-E-W3-E07-INSUFFICIENT`
   demonstrates the current production empty state is already honest (no change proposed there)
   and names exactly why no comparison is possible (2 completed matches, below the engine's own
   bar).
5. **Accepted trade-offs**: the window breakdown's dates and eligible-match totals come from the
   UI-Lab fixture's own real match list (exact, not approximated, within this fixture) — but the
   production `TeamSeasonPattern` contract itself still has no equivalent per-window boundary
   field (`CURRENT_STATE_AUDIT.md` §4, `BLOCKERS.md` BLK-E07-01), so a real production match set
   would need the same fixture-level match dates this UI-Lab wrapper assumes are already
   available to the caller. It is UI-Lab-only; adding it to production `TeamPatternsTab` is a
   separate, unauthorised shared-component change.

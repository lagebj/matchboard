# Gate G Implementation Status

Gate G is Controlled Production Convergence: bringing the adoption units Gate F specified
(`PRODUCTION_ADOPTION_MATRIX.md`, `PRODUCTION_CONTRACTS.md`) into the real application, one
bounded, sequential pull request at a time (`DEPENDENCY_GRAPH.md`). This document is the running
record of what has actually shipped — it does not replace or duplicate the Gate F contracts, and
it is not a new programme-management framework: one row per adoption unit, updated as each PR
merges.

| Unit | Slice | Status | PR | Notes |
|---|---|---|---|---|
| `AU-A2` | G1 | `MERGED` | [#882](https://github.com/lagebj/matchboard/pull/882) @ `3fcefafdf86d5c640793de6a87fb0de0cd368492` | Round Board / Today decision anatomy (A03-S1..S4). See "AU-A2" below. |
| `AU-D2` | G1 | `IMPLEMENTED_AWAITING_REVIEW` | (this PR) | Player Detail match coverage. Gate F's `ALREADY_CONFORMANT` classification was component-level only — the production loader had a real end-to-end gap. See "AU-D2" below. |

## `AU-A2` — Round Board / Today decision anatomy

**Status (2026-12-08 reconciliation):** `MERGED` as [#882](https://github.com/lagebj/matchboard/pull/882) @ `3fcefafdf86d5c640793de6a87fb0de0cd368492`. The row below previously read `IMPLEMENTED_AWAITING_REVIEW` because it was written in that same PR, before merge — this reconciliation only updates the status to reflect the merge that has since happened; it does not add any new verification claim beyond what the PR's own record (below) already stated.

**Scope:** adopt the approved A03 situation/action/consequence/reason anatomy over the real,
unmodified `isPlanningBoundaryClosed()`/`computeRoundPlanIntegrity()` domain logic — no new
server action, no schema change, no new authorization rule (per the Gate G kickoff brief's
explicit non-goals).

**What changed:**

- **A03-S1 (actionable decision):** already conformant for the *primary* decision on Today
  (`TodayNextAction` + `TodayDecisionWhy`) and for Selection-decision rows
  (`TodaySelectionDecisions`) — both already rendered the full anatomy before this PR. The one
  real gap was *secondary* plan-integrity signals on Today (`TodayPlanningAttention`), which
  rendered situation/consequence/action but silently dropped the inspectable reason
  (`PlanIntegritySignal.classificationReason`) even though the field already existed. Fixed by
  rendering it inline, matching the existing always-visible convention (ADR-0142) rather than
  introducing a new toggle interaction on Today.
- **A03-S4 (plan-integrity signal with source context):** Round Board's attention rail
  (`RoundBoardRail`) dropped `consequence`/`classificationReason` entirely before they ever
  reached the view model — the fields were discarded at the very first mapping site
  (`rounds/[matchRoundId]/page.tsx`'s `warnings` construction). Threaded through unmodified:
  `PlanIntegritySignal` → page `warnings` → `round-board.tsx`'s `attentionItems` →
  `RoundBoardAdapterInput.attentionSignals` → `RoundBoardAttentionItem` → a new "Why?" disclosure
  in `RoundBoardRail` (collapsed by default — the rail is a dense, space-constrained list, unlike
  Today's full-width section). No second plan-integrity resolver was introduced anywhere in this
  chain.
- **A03-S2 (closed plan, read-only review):** already conformant — Round Board already hides
  Regenerate/Clear and shows a closed-boundary `DecisionBanner` whenever
  `isMatchRoundPlanningEditable()` reports `editable: false`, with no fake-enabled control. The
  one real gap: the banner's description text was a generic restatement, not the boundary
  function's own precise `reason` string (which it already computes:  "kickoff passed" / "live
  reporting started" / "planning closed", per match). Fixed by threading
  `roundPlanningBoundary.reason` through as a new `planningBoundaryReason` prop, shown verbatim
  when supplied, falling back to the prior generic text only when it is absent (never a case in
  production).
- **A03-S3 (permission denied, no private-data disclosure):** **no in-page "permission denied"
  card exists for Today/Round Board, and this PR does not add one.** Verified directly: both
  surfaces gate only on organisation membership (`requirePageActorContext`), not on
  `OrganisationRole` — any member (including `VIEWER`/`SUPPORT`) can already read full squad/
  planning data; role gating exists only for mutation. The one real, already-correct denial
  boundary is tenant isolation: a cross-organisation `matchRoundId` resolves to "not found", never
  another organisation's data, enforced by the tenantRLS extension's where-clause injection
  (ADR-0087), not by anything either page computes itself. Building an in-page role-based denial
  state (closer to the A03-S3 fixture's literal visual form) would require a new authorization
  distinction — explicitly out of scope per the Gate G kickoff brief's own non-goal list ("No new
  authorization rules"). This PR instead adds a regression test
  (`compute-plan-integrity-tenant-scoping.test.ts`) proving `computeRoundPlanIntegrity()` — the
  exact function both decision-anatomy surfaces depend on — never returns one organisation's
  plan-integrity signals under another organisation's tenant context, and fails closed with no
  tenant context at all. If an in-page, role-scoped denial state is ever wanted for Today/Round
  Board, that is a new product-policy question for the product owner, not an AU-A2 engineering
  gap.

**Reused without duplication:** `isPlanningBoundaryClosed()`, `isMatchRoundPlanningEditable()`,
`computeRoundPlanIntegrity()` (all unmodified). No new component replaces an existing one — the
existing `TodayPlanningAttention`/`RoundBoardRail` components were extended in place.

**Classification:** implementation-only against already-approved design authority
(`gate-a-golden-2026-10-16`) and already-governing ADRs (ADR-0126, ADR-0142, ADR-0157, ADR-0163,
ADR-0167) — no new ADR required.

**Recommended next G1 unit (as recorded by AU-A2):** `AU-D2` or `AU-D5`. `AU-D2` is now addressed
below.

## `AU-D2` — Player Detail match coverage

**Gate F classification:** `ALREADY_CONFORMANT` (`PRODUCTION_ADOPTION_MATRIX.md`,
`PRODUCTION_CONTRACTS.md`). **This PR's finding: that classification was component-level only and
did not hold end-to-end.** `PlayerMatchTimeline` itself (the approved `GATE-D-W1-D04-FULL`/
`GATE-D-W1-D04-PARTIAL` component) already rendered `minutes: number | null` and empty
`actualPositions` correctly — its own presentation contract was genuinely conformant, which is
presumably what Gate F verified. What Gate F did not verify is whether the *production loader*
feeding that component could ever actually produce the D04-PARTIAL states. It could not:
`get-player-match-history.ts`'s `PlayerMatchHistoryEntry.minutes` was typed as a non-nullable
`number`, unconditionally derived from `getPlayerActualPositionHistory()` — itself driven
entirely by `ActualPositionInterval`. A match with a confirmed appearance (post-match report
`REPORTED`/`LOCKED`, attendance recorded) but zero qualifying `ActualPositionInterval` rows (e.g.
Live Reporting was never used for that match, so no lineup/rotation data existed to derive
intervals from) was **entirely absent** from the Matches tab — not shown with unknown minutes,
simply not shown at all — even though that same match already counted toward
`getPlayerAllTimeStats()`'s season-appearance total (`effective-participation.ts`). Per the
`DECISION_REGISTER.md` DR-2 disposition (ADR-0164), this did not involve `ActualPositionInterval`
being bypassed by a competing positional authority — the gap was the absence of any
participation-without-position-evidence path at all, not a second source of position truth.

**What changed (`src/lib/players/get-player-match-history.ts`):**

- `PlayerMatchHistoryEntry.minutes` is now `number | null`.
- The loader now also queries confirmed-but-interval-free appearances directly from
  `PostMatchPlayerActual` (League) and `EventPostMatchPlayer` (Event), gated by the **same**
  confirmed-attendance rule already authoritative for this player's season totals
  (`getLeaguePlayerAllTimeStats`'s `attendanceStatus: { not: "NO_SHOW" }` / report
  `REPORTED`/`LOCKED`, and `getEventPlayerAllTimeStats`'s `attendanceStatus: "PRESENT"` / report
  `REPORTED`/`LOCKED`, both in `src/lib/selection/effective-participation.ts`) — not a new policy.
  These rows are merged with the existing interval-derived rows, sorted, and capped at the
  existing history `limit`, never duplicating a match that has both.
- For these confirmed-but-interval-free rows: `actualPositions: []` always (no position evidence
  exists); `minutes` is `null` for League (no independent minutes field exists in
  `PostMatchPlayerActual` at all — a genuine, disclosed domain gap, not fabricated), and for Event
  is read directly from `EventPostMatchPlayer.minutesPlayed` when it happens to be non-null.
  **Investigated and disclosed:** `minutesPlayed` is not an independently human-entered figure —
  it is itself only ever backfilled from this same match's `ActualPositionInterval` rows
  (`populateEventPlayerActualPositions`, `src/lib/evidence/actual-timeline.ts`), and only when
  currently `null`. It can still be legitimately non-null with `actualPositions: []` because that
  backfill excludes only `BENCH` intervals, not `"unknown"`-position ones (a substitution recorded
  without a resolvable in/out slot) — a real, already-existing asymmetry in the interval pipeline,
  not something this PR introduces. Reading an already-persisted field at read time is honest
  reuse regardless of how its own write path happened to populate it.
- `player-detail-production-adapter.ts`: `totalMinutes()` now skips `null` rows (contributes
  nothing, never a fabricated recorded zero) instead of assuming every row has a number. Two
  Evidence-tab stories (`position-concentration`, `match-context-phase`) previously sized their
  "matches with recorded position data" sample off raw `matchHistory.length`, which was accurate
  only because every row used to have position data by construction — now corrected to count only
  rows with non-empty `actualPositions`, otherwise a confirmed-but-position-free match would
  silently inflate that sample and its confidence tier.

**Verified as not implementable within AU-D2's bound:** "known minutes, unknown position" for a
**League** match with zero qualifying intervals. No field in `PostMatchPlayerActual` (or anywhere
else reachable from a `Match`) independently records minutes — only `ActualPositionInterval`
does, and per ADR-0164 that stays canonical for position evidence; inventing a second minutes
source for League was out of this PR's bound ("Do not calculate missing minutes from scheduled
match duration... or other approximations", "Avoid migrations and new write paths"). This case
correctly falls back to `minutes: null` for League, same as "no minutes at all" — a disclosed,
honest gap, not a blocker on the rest of the unit (Event already supports this exact
distinction via `minutesPlayed`, and the dominant, previously-fully-invisible case — no minutes
and no position for either source — is now fixed).

**Reused without duplication:** `getPlayerActualPositionHistory()` (unmodified — still the single
source for interval-derived rows), the existing confirmed-attendance rule from
`effective-participation.ts` (not re-implemented, re-applied — ***superseded for League by the
PR #883 remediation below***, which deliberately tightens League's own rule), and the existing
goal/assist/selection lookups (their match-key lists were widened to cover the newly-surfaced
matches, not rebuilt). `PlayerMatchTimeline`, `player-matches-view-model.ts`, and the UI Lab D04
candidates are all unmodified.

**Classification:** correction to Gate F's `ALREADY_CONFORMANT` call (component-level
conformance was real; end-to-end conformance was not) — implemented within already-governing
ADR-0164, no new ADR required, no schema change, no new write path.

**Tests:** `src/lib/players/__tests__/get-player-match-history.test.ts` — 8 new real-DB integration
tests (confirmed League appearance with no interval; `DRAFT`-report exclusion; `NO_SHOW`
exclusion; tenant-isolation under the wrong organisation's filter; no duplication when both an
interval and a confirmed row exist; Event `minutesPlayed` passthrough with and without a value;
`LATE_ADDITION` exclusion matching the existing season-stats rule). `player-detail-production-
adapter.test.ts` — 3 new tests (null-minutes aggregation, `buildMatchesInput` null passthrough,
Evidence-story sample-size correction). All pre-existing tests in both files pass unmodified.

**Production-data conformance:** verified directly against the real Prisma schema and query
boundary (`get-player-match-history.test.ts`), not against hand-built `PlayerMatchRow` fixtures.

**Component-level rendering conformance:** unchanged from Gate F — `PlayerMatchTimeline` was not
touched, and the approved `GATE-D-W1-D04-FULL`/`GATE-D-W1-D04-PARTIAL` UI Lab captures already
demonstrate its rendering of these exact states.

**End-to-end experience conformance:** D04-FULL now PASS (was already reachable); D04-PARTIAL now
PASS for Event and for League's "no minutes, no position" row; PARTIAL (disclosed, not
implementable within this PR's bound) for League's "known minutes, unknown position" row
specifically, for the reason above.

**Visual Authority / design approval:** not applicable to this PR — no UI Lab candidate, shared
Touchline/match-detail component, or manifest was touched (ADR-0159's gate scopes to those); the
change is confined to the data-loader boundary beneath an already-approved, unmodified component.

**Recommended next G1 unit:** `AU-D5` (per `DEPENDENCY_GRAPH.md`). The other nine Gate F G1 units
remain unstarted.

### PR #883 remediation (2026-12-08)

An independent review of PR #883 (at HEAD `c4977598c327505a58b81c4435a6082784269542`) raised four
findings, all dispositioned in the same PR before merge.

**F883-01 (BLOCKING, RESOLVED) — unknown League attendance was not a confirmed appearance.** The
League confirmed-only query used `attendanceStatus: { not: "NO_SHOW" }`, which also admits
`UNKNOWN`. Investigated the actual write path rather than assuming: `completeReport()`
(`src/lib/reports/report-mutations.ts`) refuses the DRAFT/REPORTED → LOCKED transition while any
player has `UNKNOWN` attendance, and `REPORTED` is otherwise only ever reached by reopening an
already-LOCKED report one step back down — `report-domain.ts`'s own comment confirms "no current
writer produces [REPORTED from DRAFT]" — so by the normal write path `UNKNOWN` cannot survive to a
REPORTED/LOCKED report at all, and `{ not: "NO_SHOW" }` / `{ equals: "PRESENT" }` are equivalent
there. They are **not** equivalent for data that reached that state outside the normal write path
(legacy data, import, direct repair): `src/lib/data-integrity/audit-data-integrity.ts`'s existing
`REPORTED_REPORT_HAS_UNKNOWN_ATTENDANCE` check (`ERROR` severity) already recognizes exactly this
combination as a data-integrity violation, with the explicit recommended action "Resolve
attendance before trusting appearance counts. Do not automatically convert UNKNOWN." The League
confirmed-only query was tightened to `attendanceStatus: "PRESENT"` (Event's was already strict
`"PRESENT"`, unaffected). `effective-participation.ts`'s season totals were deliberately **not**
touched — they still treat `UNKNOWN` as counted, which is this PR's documented, intentional
divergence, not a bug in either reader: if that divergence is ever observed in real data, it is a
signal to run the data-integrity audit and repair the underlying report, not evidence that the
Matches tab or the season totals are wrong. A new test
(`diverges from getPlayerAllTimeStats() for UNKNOWN attendance by design`) pins this down directly
rather than leaving it an unverified comment.

**F883-02 (MAJOR, RESOLVED) — the participation summary's "All time" label covered two different
time windows.** `PlayerParticipationStrip`'s `matches`/`goals`/`assists` are genuinely all-time
(from `getPlayerAllTimeStats()`), but `minutes`/`starts` are summed only over the queried
`matchHistory` window (most recent 20 matches by default) — a pre-existing asymmetry AU-D2 made
materially worse, since some rows in that window can now be `minutes: null`. Fixed the label text
at both Overview and Matches-tab call sites
(`src/app/(app)/o/[orgSlug]/players/[playerId]/page.tsx`) to
`"All time (minutes/starts: recent matches)"` — Option B from the remediation brief (distinguish
scopes in the label) rather than Option A (a new all-time minutes/starts aggregation path, which
does not exist anywhere in the codebase today and would be a disproportionate addition for a label
accuracy fix). Deliberately did **not** edit `player-participation-strip.tsx` itself: it is a
shared `src/components/touchline/**` component, and editing it would trigger the Visual Authority
Gate (ADR-0159) via `ui-lab-visual-review.yml`'s path filter — confirmed by reading that filter
directly, not assumed. The page-level string change is outside every watched path, so the gate
does not trigger, matching this PR's actual `Visual Authority Gate: NOT_APPLICABLE` check result.
Not covered by a dedicated test: `page.tsx` has no existing render-test harness, and building one
solely for a copy-string assertion would be disproportionate; verified instead by direct code
inspection of both call sites.

**F883-03 (MAJOR, RESOLVED) — minutes without position evidence could inflate a positional
explanation.** The `position-concentration` Evidence story used the same general
`recordedMinutes()` (renamed from `totalMinutes()` for clarity) as Overview/Matches, which also
counts a confirmed Event appearance's `minutes` even when `actualPositions` is empty (e.g. an
interval with an unresolved `"unknown"` position — real playing-time evidence, never position
evidence). Added `positionSupportedMinutes()`, which only sums rows with at least one recorded
actual position, and switched the `position-concentration` story to it exclusively; the
interpretation text was reworded from "minutes of actual playing time" to "minutes of
position-backed playing time" to make the distinction legible in the UI itself, not just in code.
`recordedMinutes()` remains unchanged and still used by `buildOverviewInput()`/`buildMatchesInput()`
— those are legitimately about general playing time, not position evidence, so they were not
switched.

**F883-04 (MINOR, RESOLVED) — missing boundary regression coverage.** Extended the existing
real-DB integration suite (no parallel synthetic test architecture) with: League `UNKNOWN`
attendance on both REPORTED and LOCKED reports (excluded); Event `UNKNOWN` attendance (excluded);
the `UNKNOWN`-vs-season-stats divergence test above; a `CANCELLED` match and a future-dated match
each with a REPORTED report and confirmed attendance (both still surfaced — the report's own
completion is the single authoritative gate this loader relies on; neither case is blocked by the
existing write path, so a reader-side policy was deliberately not invented for them, per the
remediation brief's own instruction); an explicit `minutesPlayed: 0` staying `0`, never `null`;
and a limit/ordering test proving a newer confirmed-only appearance is never displaced by an older
interval-backed one under a tight `limit`. Plus three new `player-detail-production-adapter.test.ts`
tests for the position-supported-minutes distinction (known position, no position, and a
no-minutes case). All pre-existing tests in both files still pass unmodified.

**Residual, disclosed limitations (unchanged from the original AU-D2 record):** League's "known
minutes, unknown position" row remains unsupported (no independent minutes field exists for
League). The `UNKNOWN`-attendance divergence between this loader and `effective-participation.ts`'s
season totals is intentional and documented above, not a defect; reconciling the two (if ever
wanted) is a separate, future domain-policy decision, not part of this remediation.

**Verification:** `npx tsc --noEmit` clean; `npm run validate -- --fast` all steps pass (lint
warnings present, in `src/lib/selection/compute-plan-integrity.ts`, are pre-existing and unrelated);
`npm test` (both vitest configs) green; `npm run terminology:check` / `npm run docs:check` clean.
CI and Security checks verified against the actual pushed HEAD (see the PR for the exact SHA and
check results). `Visual Authority Gate`: `NOT_APPLICABLE` — confirmed no `src/components/touchline/**`,
`src/components/matches/match-detail/**`, `src/app/dev/ui-lab/**`, or `src/app/touchline.css` path
was touched by this remediation.

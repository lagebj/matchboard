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
| `AU-D2` | G1 | `MERGED` | [#883](https://github.com/lagebj/matchboard/pull/883) @ `8351ec16a427f8d7e61c6abeed443d989daac6d7` | Player Detail match coverage. Gate F's `ALREADY_CONFORMANT` classification was component-level only — the production loader had a real end-to-end gap. See "AU-D2" below. |
| `AU-D5` | G1 | `MERGED` | [#884](https://github.com/lagebj/matchboard/pull/884) @ `66397249e231937873f28095e51a38e7ecc94b22` | Evidence lineage / supersession display (`GATE-D-W1-D09-LINEAGE`, `GATE-D-W1-D09-AMBIGUOUS`) in the Player Detail Evidence tab. See "AU-D5" below. |
| `AU-A1` | G1 | `MERGED` | [#886](https://github.com/lagebj/matchboard/pull/886) @ `7ea70cc3008e4b28c7ed7b739ba3e0462dc7b596` | Match identity/lifecycle presentation conformance (A01, A02), the disclosed cancelled-state regression gap, and a PR-review remediation round for cancellation precedence in Today's Matchday action/phase. See "AU-A1" below. |
| `AU-D1a` | G1 | `MERGED` | [#888](https://github.com/lagebj/matchboard/pull/888) @ `d0dbe32a751b5b01c6eebb396f07992581462809` | Player Detail exact-tactical position-evidence conformance (`GATE-D-W1-D01-AGREEING`/`-DIVERGING`). A remediation round found and fixed a real production defect: cancelled/not-yet-kicked-off matches could contribute position evidence to the effective profile and to automatic primary-position promotion. Also fixed a Visual Authority Gate governance defect via separate PR #889 (merged). See "AU-D1a" below. |
| `AU-A8` | G1 | `MERGED` | [#891](https://github.com/lagebj/matchboard/pull/891) @ `0305bbdd5cd5e814bcbce286732d6a21b8737443` | Assistant Coach presentation/activation parity (A05, A08). F881-01's `ALREADY_CONFORMANT` correction re-confirmed for activation/loader/presentation/injection-seam and the sequential Promote/Dismiss path; found and fixed a small audit-logging gap (dismiss was unaudited). Does **not** claim concurrent-mutation integrity — disclosed, not-fixed race (issue #890). See "AU-A8" below. |
| `AU-D6a` | G1 | `MERGED` | [#892](https://github.com/lagebj/matchboard/pull/892) @ `7da5702754664299f7b24d7c897a08aedd0e0e7a` | Assistant Coach development-hypothesis and cross-source synthesis panel (D03-*, D06-*). `ALREADY_CONFORMANT` for the real panel/loader; verified the full evidence-context pipeline end to end, not just the already-verified component. See "AU-D6a" below. |
| `AU-E1` | G1 | `MERGED` | [#893](https://github.com/lagebj/matchboard/pull/893) @ `525dd962c723afcae7afccd023095d2aa82f646c` | League temporal orientation (`GATE-E-W1-E01-MID-SEASON`, `GATE-E-W1-E01-SEASON-CLOSED`). `ALREADY_CONFORMANT` for the real production League route/view-model/components; verified end to end against the approved contract, with focused regression-coverage additions rather than a presentation rewrite. Overall verdict `PARTIAL` — see "AU-E1" below for the split domain/presentation/browser-verification breakdown and issue [#894](https://github.com/lagebj/matchboard/issues/894). |
| `AU-B3a` | G1 | `MERGED` | [#895](https://github.com/lagebj/matchboard/pull/895) @ `720efdea3f2274eb657e8f44912124da2338d6c4` | League Match Details conformance (`B06-LEAGUE-BEFORE`, `B06-LEAGUE-AFTER`). `ALREADY_CONFORMANT` for the real production Match Details route/view-model/components — the design authority itself classifies both League candidates as `CONFIRMS_SHIPPED_BASELINE`, not a design proposal. Verified the production route's canonical data and lifecycle behavior, with component-level interaction coverage (tab navigation, workspace-link destinations) added where none existed before. Authenticated browser verification and some responsive/accessibility dimensions remain incomplete. No real AU-B3a defect was found. Overall verdict `PARTIAL` (review remediation round) — see "AU-B3a" below. |
| `AU-E3` (base only) | G1 | `MERGED` | [#898](https://github.com/lagebj/matchboard/pull/898) @ `42a99f48cbd2cf4f5db4a19b94bc171272d46609` | Season Review evidence stories, base surface only (`GATE-E-W3-E03-SPARSE`, `GATE-E-W3-E03-RICH`). `ALREADY_CONFORMANT` for the real production Season Review route/selector/components. The season-over-season comparator half of E03 remains a separate, technically undesigned `NEW_CAPABILITY` and is **not** implemented here. Three real, disclosed-not-fixed source-data gaps found and filed as issues #896/#897/#899. Overall AU-E3 base verdict `PARTIAL` — see "AU-E3" below. |
| `AU-E7` (base only) | G1 | `MERGED` | [#901](https://github.com/lagebj/matchboard/pull/901) @ `05b94d0ebaf248617b456a0ef7743d833b359ebd` | Team Season Patterns / Team Detail Patterns tab conformance (`GATE-E-W3-E07-TWO-WINDOWS`, `GATE-E-W3-E07-INSUFFICIENT`). `ALREADY_CONFORMANT` for the real production Team Season Profile domain layer and Team Detail presentation. Corrected the Gate F target wording ("Season Review seasonal themes") against the real ownership chain — the production surface is Team Detail's own Patterns tab, not a Season Review tab. Found and fixed three real, previously-undetected navigation defects: an invalid/cross-organisation `periodId` crashed the route instead of falling back safely; the Team Detail season-change redirect shim silently dropped its own query string; and ordinary season selection used an organisation-unscoped path that redirected a coach with more than one eligible organisation membership to `/organisations` instead of preserving Team Detail's own already-known organisation context. A fourth, identical pair of defects in the sibling Teams-overview redirect/selector was disclosed and extended into issue #900, not fixed here (out of this unit's named ownership). The per-window breakdown half remains a separate, technically undesigned `NEW_CAPABILITY`, **not** implemented here. Overall AU-E7 base verdict `PARTIAL` — see "AU-E7" below. |
| G2 / `MatchTacticsPanel` seam | G2 | `MERGED` | [#903](https://github.com/lagebj/matchboard/pull/903) @ `ce81448b14402f24e67307a68fa97b9c09ad7109` | First of seven Slice G2 injection seams. Typed, atomic injected mode for the real production `MatchTacticsPanel` and its three nested controls (`AbsenceControl`, `AddPlayerDialog`, `FormationLibraryDrawer`); production behavior unchanged except one disclosed same-branch fix (failed initial load now reachable as an error + Retry state instead of an indefinite "Loading…"). Disclosed-not-fixed: issue [#902](https://github.com/lagebj/matchboard/issues/902). Merged 2026-12-13. See "Slice G2" below. |
| G2 / `PlannedPlayingTimePanel` seam | G2 | `MERGED` | [#904](https://github.com/lagebj/matchboard/pull/904) @ `99850924591d33822270eca297aa70b4a183115e` | Second of seven Slice G2 injection seams. Typed, atomic injected mode for the real production `PlannedPlayingTimePanel`; production self-fetch behavior unchanged. Merged 2026-12-14. See "Slice G2" below. |
| G2 / `CoachingIntentSelector` seam | G2 | `MERGED` | [#905](https://github.com/lagebj/matchboard/pull/905) @ `fab3120a651d9d7cd9f847256e421bdf0c1090e2` | Third of seven Slice G2 injection seams. Completes and hardens the existing Gate C W2 (P1-06) per-operation override pair into one atomic, typed `injection` contract; both legacy overrides remain accepted but only as a complete pair. Also fixes a pre-existing reliability gap: a failed/thrown set or remove previously still (or could still) appear saved. One review-remediation round (same PR, before merge) fixed two further findings: a Round Board integration-boundary gap (an incomplete/absent coaching-intent command pair could still reach production) and a source-kind-switching gap (legacy override pair <-> `injection` could swap without remounting). Merged 2026-12-14. See "Slice G2" below. |
| G2 / `MatchFormatOverrideControls` seam | G2 | `MERGED` | [#908](https://github.com/lagebj/matchboard/pull/908) @ `21f283853462ec31c0dabbfce0e19dbd05bc533d` | Fourth of seven Slice G2 injection seams. Typed, atomic injected mode for the real production `MatchFormatOverrideControls`'s single mutation; production self-fetch-free, prop-driven behavior unchanged except one disclosed same-branch fix (a thrown/rejected mutation now produces a controlled error via `try`/`catch`, previously unguarded). One review-remediation round (same PR, before merge) fixed a further real finding: the component never reconciled a changed authoritative `matchOverride`/`inheritedFormat` for the *same* match (only a `matchId` change was handled), so an external override removal/replacement by another coach went unreflected while the page stayed open; fixed with a structural-equality reconciliation pass and a locally-confirmed-mutation acknowledgement mechanism that also resists stale server-prop reverts. Disclosed-not-fixed: issue [#907](https://github.com/lagebj/matchboard/issues/907) (ADR-0146's freeze point is not honoured once a `LiveMatchSession` ends, since the lookup filters on `status: "ACTIVE"` only). Merged 2026-12-15. See "Slice G2" below. |

**Slice G1 reconciliation (2026-12-13):** PR #901 (`AU-E7` base) merged on 2026-12-12 as
`05b94d0ebaf248617b456a0ef7743d833b359ebd`, overall `AU-E7` base verdict `PARTIAL` (unchanged —
not upgraded). All eleven Slice G1 adoption units are now merged; Slice G1 is complete **within its
own defined scope only**. Every limitation the G1 units disclosed remains open and unresolved by
that completion — notably the `AU-E3` season-over-season comparator and the `AU-E7` per-window
breakdown (both still undesigned `NEW_CAPABILITY` halves), the existing source-data correctness
issues (#896, #897, #899, #900, #894 and the others listed under "AU-E7" item 21), and the
authenticated-browser / full responsive-accessibility verification gaps recorded as `UNVERIFIED`/
`PARTIAL` per unit. No G1 `PARTIAL` verdict is upgraded to `PASS` by this reconciliation. Gate G as
a whole is **not** complete — Slice G2 is in progress (see "Slice G2" below) and Slices G3–G13
remain.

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

**Status (2026-12-08 reconciliation, from AU-D5):** `MERGED` as [#883](https://github.com/lagebj/matchboard/pull/883) @ `8351ec16a427f8d7e61c6abeed443d989daac6d7`. The row above previously read `IMPLEMENTED_AWAITING_REVIEW` because it was written in that same PR, before merge — this reconciliation only updates the status to reflect the merge that has since happened (mirroring the same correction already applied to `AU-A2` above); it adds no new verification claim beyond what the PR's own record (below) already stated.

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
  > **F883-06 correction (2026-12-08):** this bullet is the original PR #883 commit's design —
  > accurate as of that commit, and preserved here unedited as the historical record. It is **no
  > longer accurate for League** as of the "PR #883 remediation" sections below: the first
  > remediation (F883-01) deliberately tightened League's query from
  > `attendanceStatus: { not: "NO_SHOW" }` to `attendanceStatus: "PRESENT"`, specifically so it no
  > longer matches `effective-participation.ts`'s rule for `UNKNOWN` attendance. Event's query was
  > already `"PRESENT"` and is unaffected. See "PR #883 remediation" → F883-01 below for the full
  > reasoning and the intentional, documented divergence this created.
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
> **F883-06 correction (2026-12-08):** the claim above that a cancelled/future match "still
> surfaced" was accurate for this (F883-01..04) remediation's own commit, and is preserved
> unedited as the historical record of what that commit actually did and why (the review brief it
> answered explicitly asked for "no new reader-side policy" for that case at the time). It is
> **no longer accurate**: a follow-up review (F883-05 below) determined this was itself the
> blocking defect, and both of the tests that asserted "still surfaced" were replaced (not kept
> alongside new ones) with tests asserting exclusion. See F883-05 below for the real fix and its
> tests.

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

### PR #883 second remediation (2026-12-08)

A follow-up independent review found one blocking issue in the first remediation and one
documentation inconsistency.

**F883-05 (BLOCKING, RESOLVED) — future and cancelled matches could appear as completed player
appearances.** Neither path the first remediation added excluded a match whose own lifecycle
facts contradict "this was a completed appearance": a `CANCELLED` match, or one whose scheduled
`startsAt` has not yet passed `now`, could still surface via the confirmed-attendance fallback
(F883-01's own regression tests asserted this as the expected behavior) — and, independently of
that fallback, via an interval-backed row too, since `getPlayerActualPositionHistory()`'s rows
were never checked against the match's lifecycle at all. ADR-0101's existing
`isPlanningBoundaryClosed()`/`deriveMatchLifecycleStatus()` (`src/lib/selection/
planning-boundary.ts`) already derive this exact distinction, but calling either of those
directly would mean interpreting a display-oriented label (`"cancelled"`/`"done"`/etc.) merely to
extract two raw facts, and `isPlanningBoundaryClosed()` additionally closes on unrelated planning
facts (`planningClosedAt`, `liveSessionStatus`, `reportStatus`) that have nothing to do with
whether a match is eligible to be presented as a *completed historical appearance* — reusing it
directly would have been reusing the wrong question. Instead, added one new, narrowly-scoped,
exported pure function to that same file: `hasMatchKickedOff(startsAt, now)` — the real
`startsAt <= now` instant check (ADR-0101's own 2026-09-17 bug-fix language, never the coarser
`hasLeagueMatchPassed()` display-day boundary) factored out of what was previously four separate
inline copies in that file, none of which were touched to make this change. `getPlayerMatchHistory()`
now rejects a row (from either source) when `status === "CANCELLED"` or `!hasMatchKickedOff(startsAt, now)`.
No second lifecycle state machine was introduced; no existing lifecycle function's behavior
changed.

A `now: Date = new Date()` parameter was added to `getPlayerMatchHistory()`'s signature (defaulting
to the real clock in production) so tests can supply deterministic time values — no test in the
new suite depends on the real wall clock.

**The history-limit interaction:** `getPlayerActualPositionHistory()` was previously called with
the caller's own `limit` directly, which is now wrong — lifecycle filtering happens *after* that
fetch, so an ineligible recent match could consume a slot an older eligible match should have had.
Fixed by requesting a larger candidate pool from that call (`Math.max(limit * 2, 40)`) before
filtering, sorting, and only then slicing to the real `limit`. This has **no additional database
query cost**: `getPlayersActualPositionHistory()`'s own Prisma query already fetches every
`ActualPositionInterval` row for the player unconditionally (confirmed by reading it directly,
not assumed) and only applies its `queryLimit` as an in-memory slice afterward, so requesting more
of an already-unbounded result set is free. This is a bounded multiplier, not an unlimited fetch.
The confirmed-attendance fallback queries were already unbounded (no `take`/limit at all), so they
needed no equivalent change.
> **F883-07 correction (2026-12-08):** this fixed buffer (`Math.max(limit * 2, 40)`) is itself
> the defect a third review identified — preserved above unedited as the record of what this
> commit actually implemented and believed sufficient at the time. **It is not sufficient**: no
> finite buffer can guarantee "the `limit` newest eligible appearances" against an arbitrary
> number of ineligible candidates newer than the oldest eligible one (a player with 41+ cancelled
> matches more recent than their last valid one would lose it). See "PR #883 third remediation"
> below for the real fix and a regression test using exactly 41 — one more than this buffer's own
> floor of 40 — that fails against this implementation and passes against the corrected one
> (verified directly: reverted to this exact line, re-ran that one test, watched it fail with the
> expected "older match missing" symptom, then restored the fix and watched it pass).

**ADR-0164 interaction:** canonical actual-position evidence remains independent of report
completion — an interval-backed row is still never required to have a completed report, matching
the established history contract and ADR-0164's own position. Lifecycle eligibility is a
*separate* gate applied identically to every row regardless of source; it does not make canonical
position evidence dependent on report status, it only withholds presentation of evidence attached
to a match whose own recorded lifecycle (cancelled, or not yet kicked off) contradicts "this was a
completed appearance."

**ADR-0172 was read and found not directly applicable here, not assumed compatible.** ADR-0172
establishes a closely related principle ("exclude future and cancelled fixtures from completed
historical result claims") but its decided contract is specifically about *opponent-score*
authority (`OpponentSportingEvidence` vs. canonical match results) — a different read model with a
different precedence question. This PR does not extend ADR-0172's implementation, reference it as
authority for player-appearance eligibility, or modify `buildOpponentContext()`/opponent-history
queries; it independently reaches the same lifecycle-exclusion outcome for a different surface, by
reusing `planning-boundary.ts`'s existing kickoff/cancellation facts instead.

**No data was modified or deleted.** Every example above is a *read-time* exclusion from this one
loader's output; the underlying `PostMatchPlayerActual`/`EventPostMatchPlayer`/
`ActualPositionInterval`/`Match`/`EventMatch` rows are untouched and remain available to the
existing data-integrity auditor and to direct inspection.

**Tests (`src/lib/players/__tests__/get-player-match-history.test.ts`):** the two F883-04 tests
that asserted "still surfaced" for a cancelled/future match were replaced (per this brief's own
instruction, not kept alongside new ones) with a `describe("lifecycle eligibility (F883-05)")`
block of 13 tests, all using an explicit, deterministic `now` (never the real clock): past/future/
cancelled × confirmed-attendance path (League); past/future/cancelled × interval-backed path
(League); a combined future+cancelled Event test (both paths); kickoff earlier today (included);
the exact `startsAt === now` boundary (included — inclusive, matching `hasMatchKickedOff`/
`isPlanningBoundaryClosed`'s own `<=`); one millisecond past `now` (excluded); the history-limit
buffer fix (a newer cancelled interval-backed match must not displace an older valid one under a
tight `limit`); and tenant isolation under lifecycle filtering. All pre-existing tests in this
file (31 before this addition) continue to pass unmodified except the two replaced ones.

**F883-06 (MINOR, RESOLVED) — stale documentation.** The original AU-D2 "What changed" bullet and
the first remediation's own F883-04 write-up both described behavior the codebase no longer has
(see the inline `> **F883-06 correction**` blockquotes added at each stale statement, above,
rather than editing the original text in place — preserving the chronology: what each commit
actually did and why, at the time it did it). The corrections state plainly: the match-history
fallback requires confirmed `PRESENT` attendance (League and Event alike, as of F883-01); League
all-time statistics (`effective-participation.ts`) retain their original, unchanged predicate; a
mismatch between the two remains possible if and only if a `REPORTED`/`LOCKED` report already has
inconsistent `UNKNOWN` attendance data (a scenario the existing data-integrity auditor's
`REPORTED_REPORT_HAS_UNKNOWN_ATTENDANCE` check already identifies); this difference is documented
and intentional, not silently reconciled.

**Residual, disclosed limitations (unchanged):** League's "known minutes, unknown position" row
remains unsupported. The `UNKNOWN`-attendance divergence between this loader and
`effective-participation.ts`'s season totals remains intentional and documented, not a defect.

**Verification:** see the "Verification" section of this same commit's PR description for the
exact commands run and their real results (local `build` has a known, pre-existing sandbox-only
OOM limitation unrelated to this change — see there for detail). `Visual Authority Gate`:
`NOT_APPLICABLE` — no `src/components/touchline/**`, `src/components/matches/match-detail/**`,
`src/app/dev/ui-lab/**`, or `src/app/touchline.css` path was touched.

### PR #883 third remediation (2026-12-08) — F883-07

A third independent review found the F883-05 fix's own oversampling buffer insufficient.

**F883-07 (BLOCKING, RESOLVED) — premature history truncation.** F883-05's fix requested
`Math.max(limit * 2, 40)` interval-backed candidates before applying lifecycle filtering. That
number is a buffer, not a correctness guarantee: if **more than 40** of a player's newest
interval-backed matches are simultaneously cancelled or future-dated, `getPlayerActualPositionHistory()`
never returns the older, genuinely eligible match at all — it was truncated away before lifecycle
filtering ever saw it. **The required invariant:** for every requested `limit` N, if at least N
eligible appearances exist, return N eligible appearances — eligibility must be decided over the
**complete** candidate set, with limiting applied only afterward, never the reverse.

**Why a larger fixed number was rejected:** any finite buffer has the identical failure mode one
candidate past its own size. The brief that raised this finding deliberately chose 41 — one more
than the previous buffer's floor of 40 — specifically to prove the *buffer itself*, not merely its
size, was wrong. Increasing the constant again would not have resolved the finding.

**Implementation (Option B — retrieve the complete interval-backed candidate set):**

- `src/lib/player-development/position-usage-history.ts`: `getPlayersActualPositionHistory()`/
  `getPlayerActualPositionHistory()` now accept `queryLimitPerPlayer: number | "unbounded"`
  (previously `number` only). `"unbounded"` skips the function's own final `.slice()`; every
  existing caller keeps its existing bounded numeric default (`40`) completely unchanged — this
  is additive, not a behavior change for any other consumer (`get-effective-position-profile.ts`,
  `sync-effective-position.ts`, and others were re-checked; none pass `"unbounded"`, none are
  affected). No second position-history computation engine was introduced — this is the same one
  function, one database query, one grouping/sorting pass every caller already shared; the new
  parameter only changes how much of that one already-computed, already-sorted result is
  returned.
- `src/lib/players/get-player-match-history.ts`: now calls that with `"unbounded"` and
  restructured into three phases: (1) fetch the complete interval-backed and confirmed-attendance
  candidate sets; (2) fetch minimal lifecycle facts (`startsAt`, `status`, and Event's `eventId`)
  for that **complete** candidate set, build an eligibility-filtered "shell" for every candidate
  (match identity, minutes, actual positions, started-at-kickoff — everything computable from
  canonical evidence alone), filter out ineligible shells, sort newest-first, and **only then**
  slice to the caller's `limit`; (3) fetch the expensive enrichment data (opponent name, goals,
  assists, planned role) for **only the final, already-limited set of survivors** — never the
  full candidate set.

**Performance — examined honestly, not assumed zero-cost:**

- The interval fetch itself: genuinely free. `getPlayersActualPositionHistory()`'s underlying
  `ActualPositionInterval.findMany` was already unconditional at the database level for every
  caller, before this change existed — `"unbounded"` adds no new query and no new row fetched
  there. Its in-memory grouping and sorting were also already performed over the complete fetched
  set before any slice (the slice was always the very last step) — so this part of the fix has no
  measurable additional cost over what every caller of this function already paid.
- The **real, new cost**: this loader's own lifecycle-metadata query (step 2 above) now scales
  with the player's complete interval-backed-or-confirmed candidate history, not a bounded
  window — two or three narrow, indexed-by-id columns (`startsAt`, `status`, and Event's
  `eventId`) per candidate match, for both League and Event, where it previously scaled with
  `Math.max(limit * 2, 40)`. This is real additional in-memory/row-count cost, not zero, and it is
  the minimum necessary work: eligibility cannot be decided without it. It replaces what would
  otherwise have been an even larger regression — the enrichment queries below scaling the same
  way.
- **Cost avoided by design:** the expensive queries — opponent name, `Goal`/`Assist`/`Selection`/
  `EventGoalEvent`/`EventAssistEvent` lookups — are now scoped to the final, already-`limit`-sized
  survivor set, exactly matching this loader's cost profile from before F883-05 existed at all.
  Before this fix, those queries would have scaled with the full unbounded candidate set too (a
  worse regression than the one being fixed) had `"unbounded"` been wired through naively without
  this two-phase restructuring.
- **One additional round trip, not an additional unbounded one:** splitting the previous single
  combined `Match`/`EventMatch` query (lifecycle facts + opponent name together) into two
  sequential queries (lifecycle over the full candidate set, then enrichment over the final set)
  adds one network round trip per request, because the second query's key set is not known until
  after the first one's results are filtered. This is a deliberate, disclosed latency trade for
  correctness, not a new category of unbounded cost.
- Existing consumers of the shared `position-usage-history.ts` service (`get-effective-position-
  profile.ts`'s position-evolution computation, `sync-effective-position.ts`) are unaffected —
  neither was changed, and neither passes `"unbounded"`.

**ADR-0164 / canonical evidence preservation:** unchanged in substance from F883-05 — an
interval-backed candidate's eligibility shell is built directly from its own `ActualPositionInterval`
aggregation (minutes, actual positions), never from the confirmed-attendance fallback, and a
report is still never required for it to appear.

**Tests (`src/lib/players/__tests__/get-player-match-history.test.ts`, 31 → 34):**

- The mandatory regression: 41 newer, cancelled, interval-backed League matches plus one older,
  eligible, interval-backed match, `limit = 20`. Verified directly (not assumed) that this test
  fails against the F883-05 buffer implementation (reverted the one line, re-ran, watched it fail
  with "older match missing" — the exact predicted symptom — then restored the fix and watched it
  pass).
- An eligible interval-backed appearance with **no** completed-attendance record at all (no
  `PostMatchReport`/`PostMatchPlayerActual` whatsoever) — still surfaces through canonical
  interval evidence alone, proving ADR-0164 independence was not broken by the restructuring.
- A mixed League-interval + Event-confirmed-only + cancelled-Event set: the newest N eligible
  appearances are returned correctly under both a generous and a tight `limit`, the cancelled
  match never consumes a slot, and ordering stays newest-first.
- All 31 previously-added tests (F883-01 through F883-05/06) pass unmodified — none were
  weakened, skipped, or deleted to make this pass.

**Residual, disclosed limitations (unchanged):** League's "known minutes, unknown position" row
remains unsupported. The `UNKNOWN`-attendance divergence between this loader and
`effective-participation.ts`'s season totals remains intentional and documented, not a defect.

**Verification:** see the "Verification" section of this same commit's PR description for the
exact commands run and their real results. `Visual Authority Gate`: `NOT_APPLICABLE` — no
`src/components/touchline/**`, `src/components/matches/match-detail/**`, `src/app/dev/ui-lab/**`,
or `src/app/touchline.css` path was touched.

## `AU-D5` — Evidence lineage / supersession display

**Status (2026-12-09 reconciliation, from AU-A1):** `MERGED` as [#884](https://github.com/lagebj/matchboard/pull/884) @ `66397249e231937873f28095e51a38e7ecc94b22`, merged December 8, 2026. The row and section below previously read `IMPLEMENTED_AWAITING_REVIEW` because they were written in that same PR, before merge — this reconciliation only updates the status to reflect the merge that has since happened (mirroring the same correction already applied to `AU-A2`/`AU-D2` above); it adds no new verification claim beyond what the PR's own record (below) already stated.

**Gate F classification:** `PRESENTATION_ADOPTION` (`PRODUCTION_CONTRACTS.md`,
`PRODUCTION_ADOPTION_MATRIX.md`) for `GATE-D-W1-D09-LINEAGE` and `GATE-D-W1-D09-AMBIGUOUS` —
backend (`qualitative-evidence-service.ts`, `qualitative-evidence-extraction-contract.ts`) was
already correct and is unmodified here; the gap was a genuinely new presentation layer, not a
domain-logic defect. Design authority for both scenarios is recorded as `OWNER_APPROVED*` in
`docs/ui-lab/gate-d-w1-candidates/DESIGN_AUTHORITY_REGISTER.md` — the `*` means manually
reconstructed (PR #854 @ `f38a261f`) and provisional, not independently re-verified by the live
gate (no `sourcePr` on the candidate; `npm run visual-authority:status -- --gate D` reports it
`UNVERIFIABLE`, not `APPROVED`). This PR treats that provisional state as sufficient to adopt
(per the owner's decision #6 recorded in `BLOCKERS.md`, D09 may proceed independently of the
unrelated D07/D08 authority conflict) but does not claim it as a live, re-verified approval of
this PR's own diff — see "Visual Authority" below.

**Production data path:** added one new read-only helper,
`getQualitativeEvidenceLineageForPlayer(playerId, organisationId, limit?)`
(`src/lib/evidence/qualitative-evidence-service.ts`). Every existing read helper in that file
applies `ACTIVE_RUN_FILTER` (`status: "SUCCEEDED", supersededAt: null`) and is unmodified — this
is the one new reader allowed to see superseded evidence, and it is never called from any
active-evidence consumer. It queries `QualitativeEvidenceObservation` for the player as primary
or secondary reference, groups results by the source's own identity
(`organisationId + sourceType + sourceId`, never by wording or inferred player identity — per the
AU-D5 brief's explicit instruction), and orders each group chronologically. `isActive` is derived
from the same lifecycle facts `ACTIVE_RUN_FILTER` already encodes (`status === "SUCCEEDED" &&
supersededAt === null`); the schema's own `SUPERSEDED` enum value is never set by any existing
write path and is not relied on. A group's `hasActiveObservation` is `false` only when its latest
successful run produced zero observations (the real retraction path, per
`recordDeterministicExtraction()`'s own doc comment) — the prior observations stay visible as
superseded, and nothing is fabricated to replace them. A group's `hasUnresolvedFailedAttempt`
records that a later run on the exact same source failed validation, without ever naming a cause
— the real runner (`qualitative-evidence-extraction-runner.ts`) collapses every shape and semantic
rejection into the same `failureCode: "PROVIDER_OUTPUT_INVALID"`, so a specific cause is not a
persisted fact this reader can honestly surface.

**Query bounding — original claim, then corrected (see the remediation round below for what is
actually true on this PR's current HEAD):** the first version of this reader ordered `createdAt:
"desc"` before a single `take: limit` over *every* observation for the player, reasoning that
this would only ever drop the player's oldest history. That reasoning was wrong — a `take(limit)`
over the player's combined active+superseded observations can push an old but still-*active*
observation out of the window entirely if enough newer, unrelated, superseded observations from
*other* sources exist. The remediation round below replaces this with an unconditional active-set
fetch merged with a separately bounded historical window, closing that gap. The original failed-
run lookup (a single batched `OR` across discovered groups, no N+1) is unchanged in shape — only
which runs it compares against changed; see below.

**Remediation round (pre-merge, same PR, HEAD after a review pass):** two correctness defects and
one presentation gap were found and fixed before this PR went to the owner for Visual Authority
review.

1. **Unresolved-failure detection was keyed off the wrong run.** The original code derived "the
   source's latest run" from the `extractionRun` of the observations already in hand — but a
   successful extraction that produces *zero* observations (a real retraction) has no observation
   of its own, so that run was invisible to the check. A failed attempt that occurred *before*
   such an empty successful replacement could therefore be reported as still-unresolved even
   though it had, in fact, already been superseded. Fixed by querying every `SUCCEEDED`/`FAILED`
   run for the source directly (`qualitativeEvidenceExtractionRun.findMany`, batched across all
   discovered groups in one query — no N+1) and comparing the latest `SUCCEEDED` run's timestamp
   against any later `FAILED` run, independent of whether that `SUCCEEDED` run produced an
   observation. A failed attempt that occurs *after* an empty successful replacement is still
   correctly reported as unresolved (both directions covered by dedicated regression tests).
2. **Historical query truncation could drop an active observation.** Described above. Fixed in
   this round by fetching every currently active observation for the player unconditionally (no
   `take`), merged by observation `id` with a separately bounded historical window (`take: limit
   + 1`, used to detect whether the bound was actually reached). The function's return type
   changed from a bare array to `{ groups, historyTruncated }`. **This round's `historyTruncated`
   definition was itself still wrong** — it was derived from the *combined* active+superseded
   historical query reaching `limit`, so a player with more active observations than `limit` and
   zero superseded ones was incorrectly reported as truncated. See "Second remediation round"
   below for the actual correction. Both the active and historical queries order by
   `[{ createdAt: "desc" }, { id: "desc" }]`, and the in-memory per-group sort breaks `createdAt`
   ties the same way, so ordering is deterministic even when two revisions share an identical
   timestamp — this part of the fix held up under the second round unchanged.
3. **Source identification was category-only.** Added `sourceContext` to
   `QualitativeEvidenceLineageGroup` — reused directly from the `match`/`eventMatch` relations
   already present on `QualitativeEvidenceObservation` (no new query, no schema change, no N+1:
   both relations are selected on the same observation query that already runs). For a League
   match: match date, opponent (`Match.opponent`), and a link built with the existing
   `matchHref()` helper (`player-detail-production-adapter.ts`) to `/o/{orgSlug}/matches/{matchId}`.
   For an Event match: the same, using `EventMatch.opponentName`/`startsAt`, linking to the parent
   Event's detail page (`/o/{orgSlug}/events/{eventId}`) — there is no standalone Event-match
   route, matching the existing convention `matchHref()` already encodes for Event matches
   elsewhere on Player Detail. `sourceContext` is `null`, and no date/opponent/link is rendered,
   for a source with neither relation set (e.g. a team-level reflection note) — never fabricated.
   **Known remaining limitation:** `sourceContext` is derived from whichever observation in the
   group was encountered first; this is correct in practice because every observation sharing a
   `(sourceType, sourceId)` lineage originates from the same underlying debrief/source, which is
   tied to exactly one match for its whole lifetime.

**Second remediation round (pre-merge, same PR, HEAD `0d6390fa4` → current):** the first round's
truncation fix preserved all active evidence, but `historyTruncated` itself was still wrong — it
was set whenever the *combined* active+superseded query reached `limit`, even when every one of
those observations was active and zero were superseded. A player with 101 active observations and
no superseded ones (`limit: 100`) would see every observation correctly, but the UI would still
claim older superseded history was omitted, which was never true.

Fixed by replacing the single mixed "historical" query with two queries whose predicates are
mutually exclusive by construction:
- **Active** — `ACTIVE_RUN_FILTER` (`status: "SUCCEEDED", supersededAt: null`), no `take`. Exactly
  as before: never bounded by `limit`.
- **Superseded** — the logical complement of `ACTIVE_RUN_FILTER` among observations that can
  exist at all. Every `QualitativeEvidenceObservation` is created by a `SUCCEEDED` run and no
  write path ever changes a run's `status` away from `SUCCEEDED` afterwards (confirmed by
  inspection of `recordDeterministicExtraction()`/the extraction runner), so that complement
  reduces exactly to `status: "SUCCEEDED", supersededAt: { not: null }`. Bounded by `take: limit +
  1`, same technique as before, to detect the cutoff.

`historyTruncated` is now computed *exclusively* from the superseded query's own result size —
it is `true` if and only if superseded observations were actually omitted, never merely because
the player has many active observations. The three scenarios from the remediation brief's table
(101 active / 0 superseded; 101 active / 1 superseded; 101 active / 101 superseded, all at
`limit: 100`) are covered by a dedicated regression test and all resolve correctly: the first two
report `historyTruncated: false` with every observation present, and the third reports `true`
with all 101 active observations present but superseded evidence bounded to exactly 100.

**Extraction-run query scaling (second remediation round):** the unresolved-failure check
previously fetched *every* `SUCCEEDED`/`FAILED` run for each discovered source — bounded in query
count (one batched query, no N+1), but unbounded in row count as a source accumulates
resubmissions over time. This round replaced it with two `distinct: ["sourceType", "sourceId"]`
queries ordered by `createdAt: "desc"`, on the stated assumption that Prisma pushes `distinct` +
`orderBy` down to PostgreSQL's `DISTINCT ON`. **That assumption was wrong for this schema** — see
"Third remediation round" below for the correction and why.

**Third remediation round (pre-merge, same PR, HEAD `255281e4` → current):** the second round's
`distinct` assumption does not hold here. This Prisma schema (`prisma/schema.prisma`) does not
enable the `nativeDistinct` preview feature; without it, Prisma's query engine does not push
`distinct` down as SQL `DISTINCT ON` — it fetches every row matching `where`/`orderBy` and
deduplicates in the query engine process itself. The two `distinct` queries from the second round
were therefore still bounded in query *count* (two queries, no N+1) but not in row *count*: as a
source accumulates resubmissions, the full matching row set for that status still had to be
transferred and deduplicated, just not by this application's own JS code.

Replaced with a single `groupBy()` aggregate:
```ts
db.qualitativeEvidenceExtractionRun.groupBy({
  by: ["sourceType", "sourceId", "status"],
  where: { organisationId, status: { in: ["SUCCEEDED", "FAILED"] }, OR: sourceOr },
  _max: { createdAt: true },
})
```
This is a genuine database-side aggregate — Prisma translates `groupBy` + `_max` into a real SQL
`GROUP BY ... ` with `MAX("createdAt")`, computed by PostgreSQL itself, not fetched row-by-row and
reduced in the application. It returns at most one row per `(sourceType, sourceId, status)`
combination that actually has at least one matching run, regardless of how many runs that source
has ever accumulated, and replaces both of the second round's queries with one. The correctness
argument is unchanged from the second round: only the single latest `SUCCEEDED` run's timestamp
and the single latest `FAILED` run's timestamp per source are ever needed — if the latest failure
predates the latest success, every older failure does too, so there is no case where loading more
history could change the answer. A failure is unresolved only when `latestFailedAt >
latestSucceededAt` (strict); an exact tie is **not** unresolved, preserved unchanged from the
second round and now covered by a dedicated regression test. Tenant isolation is enforced the
same way as every other query in this file: `organisationId` is a hard `where` clause on the
aggregate itself, not a post-filter — covered by a dedicated cross-organisation regression test
using a same-`(sourceType, sourceId)` but different-organisation `FAILED` run, which must not
affect the result.

Both directions from the original fix (a failure resolved by a later empty success; a failure
occurring after an empty success) remain covered by existing regression tests and continue to
pass unchanged, alongside four new tests: many successive successful/failed attempts on one
source (asserting the correct state after every transition, not just the final one); the
equal-timestamp case; multiple independent sources kept correctly separated by one aggregate
query; and the cross-organisation isolation case above.

**D09-AMBIGUOUS — adopted only as far as persisted facts support it.**
`QualitativeEvidenceExtractionRun` has no player field at all; only a *successful* run ever
produces a `QualitativeEvidenceObservation`, which is the only thing that links evidence to a
player. A fully rejected submission — `validateExtractionSemantics()` rejecting the entire
response for an unresolvable player reference, producing zero observations for anyone — is
therefore **structurally unattributable to any specific player** and does not, and cannot
honestly, appear in anyone's Player Detail lineage. This PR does not invent an attribution for it.
What *is* shown, generically, through `hasUnresolvedFailedAttempt`: when a source that already
has active evidence for this player later fails a new extraction attempt, that fact is shown
without asserting why (no "ambiguous player reference" claim, no invented submitted text) — this
is the one part of D09-AMBIGUOUS's real behavior (a failed replacement never supersedes prior
evidence) that production data actually supports for this player. The UI Lab's
`RejectedExtractionDisplay` (showing a submitted-text-plus-reason pair) was deliberately not
adapted into production: no persisted record pairs those two facts for a specific player.

**Production presentation:** `src/components/touchline/evidence/evidence-lineage-history.tsx` (new
component, `EvidenceLineageHistory`) — a server component (no client state), reusing the approved
`GATE-D-W1-D09-LINEAGE` visual direction (`Surface`/`SectionHeader`, active/superseded badge,
explicit/tentative badge, strike-through on superseded text, created/superseded dates) from
`src/app/dev/ui-lab/gate-d/d09-evidence-lineage/shared/evidence-lineage-display.tsx`, adapted to
the richer group-based production data shape rather than importing the dev-only UI Lab file
directly. Wired into the existing Player Detail "Evidence" tab
(`src/app/(app)/o/[orgSlug]/players/[playerId]/page.tsx`'s `EvidenceTab`) above the pre-existing
Assistant-Coach "evidence stories" sections — no new top-level route, no new tab, no duplicated
navigation. That tab already enforces tenant isolation once, at the page level (`db.player.findFirst`
scoped by `orgWhere`, `notFound()` otherwise) before any tab renders; the new reader additionally
takes `organisationId` as a required parameter and applies it at the query boundary itself, so it
is safe even if called from a future, differently-gated surface. Honest empty state ("No evidence
history has been recorded for this player yet.") when a player has no lineage at all.

**Mutation/action availability: read-only, by design, not by omission.** The UI Lab candidate's
Edit/Retract controls are simulated local state with no server call — this PR does not ship them.
The real authorized mutation path for this evidence is resubmitting the originating post-match
debrief (`submitDebrief()`, `src/lib/post-match/debrief/service.ts`), which already supersedes via
the unmodified `recordDeterministicExtraction()` without any new mutation surface; there is no
existing authorized workflow to edit or retract a *single* extracted observation independently of
its source, and this PR does not invent one (explicitly out of AU-D5's bound). `EvidenceLineageHistory`
renders no Edit/Retract controls at all.

**Reused without duplication:** `qualitative-evidence-service.ts`'s `ACTIVE_RUN_FILTER` and every
existing active-only reader (unmodified); `recordDeterministicExtraction()` (unmodified);
`qualitative-evidence-extraction-contract.ts`/`-runner.ts` (unmodified); `Surface`/`SectionHeader`
(existing production UI primitives, not UI-Lab-only). No second supersession engine, no schema
change, no new Server Action.

**Tests:**
`src/lib/evidence/__tests__/qualitative-evidence-lineage.test.ts` — 24 real-DB integration tests
against `getQualitativeEvidenceLineageForPlayer()`. The original 11 (a single active observation;
multiple successive revisions with only the latest active; an explicit revision superseded by a
tentative one; a successful empty replacement that preserves the superseded observation without
fabricating a new one; a failed replacement surfaced generically while the previous active
observation stays active; an unchanged-fingerprint resubmission producing no duplicate entry;
independent, correctly-ordered groups per distinct source; tenant isolation under a different
organisation; no leakage of an unrelated player's source history; PAIR-scope observations
surfacing in both the primary's and secondary's own lineage; an empty-lineage player returning
`[]`) plus 9 added across both remediation rounds: a failed attempt resolved by a later successful
*empty* replacement is correctly no longer reported as unresolved (the exact Jan 1 / Jan 2 / Jan 3
scenario from the first remediation round); a failed attempt occurring *after* an empty successful
replacement is still reported as unresolved; an old active observation survives even when newer
unrelated *active* sources are numerous, with `historyTruncated: false` since none of that noise
is superseded (first round's own bug, caught and corrected in the second round — see below); no
duplicate entry when an active observation also falls inside the bounded historical window;
deterministic, reproducible ordering when two revisions share an identical timestamp;
`historyTruncated` is `false` when the superseded bound was not reached; an Event-match-linked
observation's `sourceContext` carries `EVENT_MATCH` plus the parent `eventId`; `sourceContext` is
`null` (never fabricated) for a source with no match relation; and the second round's own
dedicated regression, reproducing the remediation brief's exact table in one test — 101 active /
0 superseded, then 101 active / 1 superseded, then 101 active / 101 superseded, all at `limit:
100` — asserting at each step that every active observation is present and `historyTruncated`
reflects only the superseded count (`false`, `false`, then `true` with superseded evidence bounded
to exactly 100); plus 4 added by the third remediation round (the `groupBy` aggregate): the
correct latest-of-each-type selection across many successive successful/failed attempts on one
source, asserted after every transition; an exact-tie timestamp is not treated as unresolved;
unresolved-failure status stays correctly separated across multiple independent sources under
one aggregate query; and a same-`(sourceType, sourceId)` `FAILED` run in a different organisation
never influences the result.
`src/components/touchline/evidence/__tests__/evidence-lineage-history.test.tsx` — 9 component
tests against the real component (not a fixture-only harness): the original 4 (empty state;
active vs. superseded labelling and styling with no Edit/Retract controls present; the generic
failed-attempt note, asserted to never mention "ambiguous"; the retraction note) plus 5 added by
the remediation round: League-match `sourceContext` renders the opponent, date, and a
`/o/{orgSlug}/matches/{matchId}` link; Event-match `sourceContext` links to
`/o/{orgSlug}/events/{eventId}` instead; no match link is rendered when `sourceContext` is `null`;
the truncation disclosure renders when `historyTruncated` is `true`; and it does not render when
`false`. All new and existing tests pass; `npx tsc --noEmit`, `npm run lint`, `npm run
terminology:check`, `npm run docs:check`, and `npm run policy:verify` all pass; the full
`npm test` suite (every `vitest` project) was re-run end-to-end and remains green.

**Active-evidence isolation — verified, not assumed:** every pre-existing active-only reader
(`getQualitativeEvidenceForMatch`/`-ForTeamWindow`/`-ForMatches`/`-ForOpponent`/`-ForPlayer`) is
byte-for-byte unmodified in this PR and still applies `ACTIVE_RUN_FILTER`; the new lineage reader
is never imported by any of them, by `team-season-profile`, by Assistant Coach, or by any other
calculation consumer — confirmed by inspection, not merely by naming convention. No new numeric
score, no AI inference presented as a coach observation, no `explicitness` interpreted as a rating.

**Visual Authority:** this PR touches `src/components/touchline/evidence/evidence-lineage-history.tsx`
(and its test), which matches the `src/components/touchline/` applicable prefix in
`scripts/visual-authority/classify.mjs` — the gate is applicable, not `NOT_APPLICABLE`. This PR
does not post `/visual-approve` or `/visual-reject` on its own diff. `npm run visual-authority:status
-- --gate D` reports D09-LINEAGE/D09-AMBIGUOUS's design authority as `OWNER_APPROVED*`
(`UNVERIFIABLE` by the live tool, for the reason above) — that status describes the UI Lab
candidate's own approval record, not a statement about this PR's specific diff. The gate's own
PR-scoped check (`visual-authority-gate.yml`) is the authority on whether this PR may merge;
until the owner comments `/visual-approve <sha>` on this PR, it stays `PENDING`/awaiting review —
this document does not assert a merge-ready visual approval that has not actually happened.

**Classification:** implementation-only, `PRESENTATION_ADOPTION` against already-approved (if
provisional) design authority and already-governing ADR-0152 — no new ADR required, no schema
change.

**Recommended next G1 unit:** per `DEPENDENCY_GRAPH.md`, the remaining Gate F G1 units are
unstarted; this record does not pick the next one.

## `AU-A1` — Match identity/lifecycle presentation conformance (A01, A02)

**Status (2026-12-09 reconciliation):** `MERGED` as [#886](https://github.com/lagebj/matchboard/pull/886) @ `7ea70cc3008e4b28c7ed7b739ba3e0462dc7b596`. The row and section below (including the "PR #886 remediation" subsection) previously read `IMPLEMENTED_AWAITING_REVIEW` because they were written in that same PR, before merge — this reconciliation only updates the status to reflect the merge that has since happened (mirroring the same correction already applied to `AU-A2`/`AU-D2`/`AU-D5` above); it adds no new verification claim beyond what the PR's own record (below) already stated. The Visual Authority Gate's `AWAITING_APPROVAL` scenarios recorded in the remediation subsection were necessarily re-approved by the owner before this PR could merge (the gate is a required, merge-blocking check per ADR-0159) — this document does not separately re-verify that approval's content, only that the merge itself happened.

**Gate F classification:** `ALREADY_CONFORMANT` (`PRODUCTION_ADOPTION_MATRIX.md`,
`PRODUCTION_CONTRACTS.md`) for A01/A02, naming `src/components/touchline/match/
operational-match-card.tsx`, `match-score-header.tsx`, `touchline-widget.tsx`, and
`src/lib/matches/match-presentation.ts` as the production owners, with one disclosed gap: "A02
doesn't yet demonstrate the `cancelled` lifecycle state."

**This PR's finding: the classification is correct for the named components' own rendering logic,
but the production-wiring description is stale for one of the two surfaces, in the same spirit as
`AU-D2`'s "component-level vs. end-to-end" correction.** Verified directly, not assumed:

- **Today match card.** `OperationalMatchCard` (via its thin wrapper, `NextMatchHero`) has **zero
  real production callers** today. `grep`-confirmed: the only non-test, non-`dev/ui-lab`
  references to either symbol are `next-match-hero.tsx`'s own definition and a doc-comment mention
  in `today-next-action.tsx` explaining that ADR-0143 ("Today Matchday Follow-up") moved the
  featured-upcoming-match role to a different, later component, `TodayMatchday`
  (`src/components/touchline/today/today-matchday.tsx`). `TodayMatchday` does **not** consume
  `MatchPresentation`/`buildMatchPresentation()`/`matchPresentationPhase()` at all — it derives its
  own "Played"/"Report incomplete"/"FT" labels directly from `match.lifecycleStatus` and
  `match.score` (already disclosed and partially fixed once before, for issue #853 — see that
  component's own top-of-file comment). This is not a new competing lifecycle *engine*
  (`resolveTodayMatchdayPhase()` still defers to the real `MatchLifecycleStatus` facts, never
  re-derives them from timestamps alone where a canonical status exists), but it is a second,
  independent lifecycle-to-label *presentation* mapping, and until this PR it had no `cancelled`
  case at all.
- **Match Details header.** `MatchScoreHeader`'s only real (non-test, non-`dev/ui-lab`) production
  caller is Follow Live (`follow-live-client.tsx`), matching its own doc comment ("the raised-card
  scoreboard treatment used by Follow Live and the read-only viewer") — it is not actually mounted
  on the League/Event Match Details route. That route's real identity surface is a different,
  real, already-correct component: `MatchIdentityCard`
  (`src/components/matches/match-detail/match-identity-card.tsx`), which already consumes
  `buildMatchPresentation()`/`matchPresentationPhase()` directly and **already has its own
  passing cancelled-state test** (`match-identity-card.test.tsx`: "cancelled match: shows the em
  dash and 'Cancelled', never a fabricated score").

Neither finding changes A01/A02's underlying verdict — every real production surface that actually
renders match identity/lifecycle (`MatchIdentityCard`, `MatchRow`/`MatchCard`/`MatchHeader` in
`src/components/ui/match-presentation.tsx`, `MatchScoreHeader` on Follow Live, and now
`TodayMatchday`) reads lifecycle truth correctly and never fabricates a score, outcome, or `FT` for
an unconfirmed/cancelled match. But `operational-match-card.tsx`/`NextMatchHero` specifically is
**not currently reachable from any real route** — it remains correct, tested, and load-bearing
only as the approved `gate-a-golden-2026-10-16` UI Lab reference (`/dev/ui-lab/gate-a/
a02-match-lifecycle`) that this verification compares production against, which is exactly why it
was not removed as dead code here (removing it would delete the golden reference Gate G's own
methodology depends on). This is recorded here, not filed as an ARR: there is no competing
behavior at runtime (only one component is ever live for this role), so it is a documentation/
governance staleness in the Gate F contract's "target production surface" description, not an
architectural mismatch with two active writers of the same truth.

**Cancelled-state regression coverage added (test-only, both named components):**
`operational-match-card.test.tsx` and `match-score-header.test.tsx` each gained a test asserting
`CANCELLED`/`Cancelled`, an em dash, no fabricated score, no outcome, no `LIVE`/`REPORT NEEDED`
reading, plus a home/away-orientation test for the cancelled case. Both components' existing
cancelled-handling code (verified by direct reading — `phase === "cancelled"` branches already
present before this PR) needed no change; only the missing regression coverage the Gate F record
disclosed was added.

**Real defect found and fixed (small, directly related, per AU-A1's own bound — no schema change,
no new lifecycle state, reuses the existing canonical `"cancelled"` `MatchLifecycleStatus`):**
`TodayMatchday`'s own phase resolver, `resolveTodayMatchdayPhase()`
(`src/lib/touchline/presentation/today-matchday-phase.ts`), had no cancelled-lifecycle case. A
cancelled match reaching this component (the real, if currently unreachable, path
`selectFeaturedTodayFootballMatch()` implements — see below) would read as upcoming:
`isPostMatch` would be `false`, so the component would render kickoff-countdown and squad/lineup
readiness copy for a match that cannot happen, and — more seriously —
`resolveTodayMatchdayAction()`'s step 7 could offer "Start live reporting" (linking to a real
live-entry route) inside the imminent-kickoff window, since nothing in the existing phase/action
resolution chain checked for cancellation. Fixed by adding a new `"CANCELLED"` phase, resolved
immediately after the existing active-live-session check and before any kickoff-proximity
arithmetic (mirroring the already-established "canonical lifecycle outranks local phase
arithmetic" principle this file already applies to `POST_MATCH`), and rendering it in
`TodayMatchday` as "Cancelled" with an em dash and no readiness/countdown copy — never collapsed
into the `POST_MATCH` or upcoming branches. `resolveTodayMatchdayAction()`'s own step 7
(`START_LIVE`) requires `phase === "IMMINENT"`, so once the phase is correctly `"CANCELLED"` that
branch can no longer fire; no change to `resolveTodayMatchdayAction()`'s own logic was needed
beyond widening its `phase` parameter's type to accept the new literal.

**Disclosed, not fixed — filed as [issue #885](https://github.com/lagebj/matchboard/issues/885):**
the fix above is currently unreachable with real data. Both upstream queries that build
`TodayMatchday`'s candidate pool filter cancelled matches out *before*
`selectFeaturedTodayFootballMatch()` ever runs — League's `get-assistant-command-centre.ts`
queries `status: "SCHEDULED"` only, and Event's `get-today-football-matches.ts` queries
`status: { not: "CANCELLED" }` — even though `selectFeaturedTodayFootballMatch()` itself
(`today-football-match.ts`) has an explicit, already-tested rule 5 for showing a cancelled match
as a quiet anchor when every same-day candidate is cancelled. Closing that reachability gap (one
way or the other — hide cancelled matches from Matchday entirely and treat rule 5 as intentionally
dead, or admit them and let this PR's fix render them) is a product/UX decision outside AU-A1's
bound, not an engineering default to make unilaterally inside this PR.

**`touchline-widget.tsx`:** inspected — a generic secondary-widget surface wrapper (squad-status
metrics, quick-action grids), not itself a match-identity/lifecycle renderer. It carries no
lifecycle logic of its own and needed no change for A01/A02 conformance.

**Responsive/accessibility/navigation:** not independently re-verified beyond what the existing
component tests and the accessible link/text assertions above already cover — no new Playwright
suite was added (AU-A1's own acceptance criterion is narrowly "add a cancelled-state fixture/test
to close the one disclosed gap," and the repository's existing UI Lab Playwright coverage already
exercises A01/A02 at the approved golden candidate, which this PR does not touch).

**Reused without duplication:** `buildMatchPresentation()`, `matchPresentationPhase()`,
`awaitingReportLabel()` (all unmodified). No second `MatchPresentation` projection was introduced;
`resolveTodayMatchdayPhase()`'s pre-existing "canonical lifecycle outranks arithmetic" pattern was
extended, not forked.

**Tests:** `operational-match-card.test.tsx` (+2), `match-score-header.test.tsx` (+2),
`today-matchday-phase.test.ts` (+3), `today-matchday.test.tsx` (+2). All pre-existing tests in
every touched file pass unmodified. `npx tsc --noEmit` clean; targeted `eslint` on every touched
file clean.

**Visual Authority / design approval:** this PR touches `src/components/touchline/today/
today-matchday.tsx`, which falls under the `src/components/touchline/` applicable prefix —
the Visual Authority Gate (ADR-0159) is applicable, not `NOT_APPLICABLE`. The change is
presentation-logic-only (new conditional branches reusing the component's own existing tokens/
typography; no new visual treatment introduced), but the gate's own check, not this document, is
the authority on whether it requires a fresh `/visual-approve`. This PR does not post
`/visual-approve`/`/visual-reject` on its own diff.

**Classification:** `ALREADY_CONFORMANT` confirmed for A01 (home/away identity, navigation,
own-team marking) and for A02's four previously-demonstrated lifecycle states; the cancelled gap
A02 disclosed is closed with real regression coverage plus one small, directly-related production
fix (not merely test coverage) in a second real production surface the original contract did not
name. No new ADR required — reuses existing `MatchLifecycleStatus`/ADR-0101 lifecycle facts
throughout.

**Recommended next G1 unit:** per `DEPENDENCY_GRAPH.md`, the remaining Gate F G1 units are
unstarted; this record does not pick the next one.

### PR #886 remediation (2026-12-09)

An independent review of PR #886 (at HEAD `0ca8d871844c5ebf4501a107126a65d8c5b93b36`) found that
the original commit's cancellation handling, while correct for the presentation it directly
touched (readiness copy, countdown, score/outcome), was not enforced consistently across the
primary-action resolver and the component's secondary control — the exact kind of partial fix
AU-A1 exists to catch, not reproduce. All three findings were fixed in the same PR before owner
review.

1. **Incorrect cancelled-match action behavior (RESOLVED).** `resolveTodayMatchdayAction()`
   evaluated `CANCELLED` through the same hard-blocker/unavailable-player/doubtful-player/
   missing-lineup/missing-tactics/decision-signal priority order as every other phase, with no
   short-circuit — so a cancelled match with, e.g., a missing lineup or an unavailable selected
   player could still recommend `Prepare lineup` or `Review squad`, contradicting the
   "Cancelled"/em-dash presentation the same commit introduced. Fixed by returning `REVIEW_MATCH`/
   `"Open match"` (pointed at the existing `reviewHref`, no consumed signal) immediately when
   `phase === "CANCELLED"`, before any readiness/blocking/decision signal is read. No new
   `TodayMatchdayAction` kind was introduced; every non-cancelled phase's priority order is
   unchanged (confirmed by the pre-existing priority-order tests, all passing unmodified).
2. **Secondary `Review lineup` control still rendered (RESOLVED).** `TodayMatchday`'s secondary
   action button rendered whenever `action.kind !== "MISSING_LINEUP"` — with finding 1 fixed,
   a cancelled match's action is `REVIEW_MATCH`, which satisfies that condition, so the ghost
   "Review lineup" button (pointing at the same `match.href` the primary "Open match" button
   already uses) would still appear. Fixed by gating it with `!isCancelled && action.kind !==
   "MISSING_LINEUP"` — a cancelled match now renders exactly one action.
3. **Cancellation vs. active-live-session precedence (RESOLVED — CANCELLED given precedence).**
   `resolveTodayMatchdayPhase()` checked `hasActiveLiveSession` before `lifecycleStatus ===
   "cancelled"`, so a cancelled match with a still-active live session would resolve to `LIVE`,
   not `CANCELLED`. Investigated rather than assumed: `deriveMatchLifecycleStatus()`
   (`planning-boundary.ts`) — the canonical lifecycle derivation every other surface in this
   codebase defers to — checks `matchStatus === "CANCELLED"` unconditionally, before any
   live/report signal, making cancellation absolutely terminal regardless of live-session state.
   `checkMatchCancellationGuard()`/`cancelMatchDomain()` (`match-domain.ts`) have no live-session
   check at all and do not end an active session as a side effect of cancelling a match — so a
   cancelled match with `hasActiveLiveSession: true` is a real, reachable combination (e.g. a
   match cancelled mid-session for an emergency), not a hypothetical. Resolved by reordering the
   checks so cancellation is evaluated first, mirroring `deriveMatchLifecycleStatus()`'s own
   precedence exactly — this resolver must not re-derive a second, competing answer for the same
   fact. No live-session persistence or cancellation mutation was changed.
4. **Regression coverage added:** `today-matchday-readiness.test.ts` (+7: fully-satisfied
   readiness, missing lineup, unavailable/doubtful players, blocking/decision signals, no
   `START_LIVE` even when live-entry is available, correct `reviewHref`/no consumed signal — all
   ignored/overridden by the `CANCELLED` short-circuit); `today-matchday.test.tsx` (+3: exactly one
   `Open match` link navigating to the supplied destination, the League/Event destination is
   preserved, and — using a deliberately conflicting `MISSING_LINEUP`-shaped readiness with a
   `START_LIVE` action passed in — the secondary `Review lineup` control still never renders,
   proving the component's own gate holds independently of the resolver); `today-matchday-
   phase.test.ts` (+1: `lifecycleStatus: "cancelled"` with `hasActiveLiveSession: true` resolves to
   `CANCELLED`, never `LIVE`). All pre-existing tests in every touched file pass unmodified.
5. **Issue #885 kept separate, unresolved, as instructed** — the upstream League/Event "today
   matches" queries that make this entire cancelled-match path currently unreachable were not
   touched in this remediation.

**Verification:** `npx tsc --noEmit` clean; targeted `eslint` on every touched file clean;
`npm run validate -- --fast` all 13 steps pass (policy-verify `DRIFT` is the expected arm64-host
advisory, ARR-0037); full `npm test` (both vitest configs) green — 877 test files, 8865 tests,
zero failures, zero skipped. The real `ui-lab-gate-c` Playwright project (not the default
`chromium` project — this spec runs under its own no-auth/no-database project against a local
`next dev` server, confirmed from `playwright.config.ts`) was run locally against every C03
scenario the Visual Authority Gate flagged (`league/prepare`, `league/verify`, `league/imminent`,
`event/prepare`, `event/verify`, `event/imminent`) across every required responsive width
(320/360/390/430/768/1440px): all 45 tests pass, confirming no regression in the PREPARE/VERIFY/
IMMINENT phases this remediation did not change.

**Visual Authority Gate:** still applicable (this PR touches `src/components/touchline/today/
today-matchday.tsx`). The gate's check on the original commit reported `AWAITING_APPROVAL` for
`GATE-C-W1-C03-LEAGUE-PREPARE`/`-VERIFY`/`-IMMINENT` and the matching `EVENT` scenarios — a
whole-file-fingerprint re-approval requirement triggered by editing a file those scenarios'
production path shares, not evidence of a visual regression (the Playwright run above confirms
their actual rendered behavior is unchanged). This remediation does not post `/visual-approve`/
`/visual-reject` on its own diff; that remains the owner's action against the new HEAD.

**Remaining limitations (unchanged from the original PR #886 record):** `OperationalMatchCard`/
`NextMatchHero` still has no real production caller; issue #885's reachability gap remains open
and untouched, as instructed.

## `AU-D1a` — Player Detail exact-tactical position-evidence conformance

**Status:** `MERGED` — PR [#888](https://github.com/lagebj/matchboard/pull/888) @ `d0dbe32a751b5b01c6eebb396f07992581462809`, merged December 9, 2026.

**Gate F classification:** `ALREADY_CONFORMANT` (`PRODUCTION_ADOPTION_MATRIX.md`,
`PRODUCTION_CONTRACTS.md`) for `GATE-D-W1-D01-AGREEING`/`GATE-D-W1-D01-DIVERGING`: "Exact-tactical
mount already shipped, unmodified." **This PR's original finding: that classification holds,
re-verified end-to-end, not just at the component-mount level.**

> **Remediation correction (2026-12-09, independent review of HEAD `417fc05d4`):** the original
> commit's "re-verified end-to-end" claim above was itself incomplete — it verified the
> declaration/evidence-blending model, the tenant boundary, and the rendering chain, but did not
> verify that every `ActualPositionInterval` the pipeline reads actually represents a real,
> completed-or-live football match. It did not. See "Lifecycle-eligibility defect found and fixed"
> below for the full account, added in the same PR before owner review. The original verification
> above is preserved unedited as the record of what that commit actually checked; this correction
> states plainly what it missed.

**Adoption-scope boundary (resolved before any code was inspected, per this unit's own brief):**
the D01 UI Lab scenarios (`SCENARIO_REGISTER.md`'s 2026-11-24 remediation) additionally mount
`ProfileRoleSummary` — a directional 14-role profile projection (ADR-0160 §6) that reuses Gate A's
`collapseTacticalToProfile`. `PRODUCTION_ADOPTION_MATRIX.md` already separates this correctly:
`AU-D1a` (this unit) covers only the real, exact-tactical 24-code mount (`PlayerCurrentStoryCard`,
`PlayerPositionMapWidget`/`TouchlinePositionMap`, `PlayerPositionProfile`,
`player-evidence-view-model.ts`); the consolidated profile-level share view is `AU-D1b`
(`NEW_CAPABILITY` — `collapseTacticalToProfile` has zero production callers, confirmed unchanged
by this PR); the profile editor's 14-role vocabulary is `AU-A5`; coach-approved primary-position
proposals are `AU-A10`/`AU-D3`; the position-map's flat-profile rendering mode is `AU-A4`. **None of
those four units is implemented by this PR.** `collapseTacticalToProfile` is not called from any
file this PR touches, and no new 14-role presentation was added to Player Detail.

**Real production path traced end-to-end, not assumed from component types:**

`players/[playerId]/page.tsx` → `getEffectivePlayerPositionProfileForPlayer()` (one call, at the
page level, shared by every tab) → `getEffectivePlayerPositionProfilesForPlayers()`
(`get-effective-position-profile.ts`) → `db.player.findMany()` (declared triple, tenant-scoped,
normalized via `normalizeCanonicalPosition()`) + `getPlayersActualPositionHistory()`
(`position-usage-history.ts`, reading only `ActualPositionInterval`, tenant-scoped, ADR-0154
sided-code-preserving) + `getObservationSignalsForPlayers()` (`position-experience-signals.ts`,
tenant-scoped) → `computeEffectivePlayerPositionProfile()` (`effective-position-profile.ts`, pure,
DB-free) → `buildPositionMapEntries()` (`player-position-map-adapter.ts`) → the real
`PlayerPositionMapWidget`/`TouchlinePositionMap`/`PositionEvidenceDot` render chain. Every link in
this chain is real, unmodified, and tenant-scoped at the query boundary — confirmed by direct
reading, not inferred from naming.

### 5.1 One effective-position model — confirmed

No second position-scoring algorithm exists in the presentation layer. `buildPositionMapEntries()`
performs a pure 1:1 field mapping from `EffectivePlayerPositionProfile.positions` — it computes
nothing. Declared primary/secondary/tertiary, actual completed-match usage (League+Event parity
via the dual-nullable `matchId`/`eventMatchId` pattern), and explicit POSITION-kind observations
are the only three inputs `computeEffectivePlayerPositionProfile()` accepts; its own type
(`MatchPositionEvidence`) structurally carries only `matchKey`/`playedAt`/`minutesByPosition` — no
field exists for planned lineup, planned rotation, formation-slot eligibility, or automatic-planning
suitability to occupy, matching ADR-0139 contract §6 and the existing
`effective-position-profile.test.ts` type-level regression
("MatchPositionEvidence carries only actual position/minutes..."). `getPlayersActualPositionHistory()`
itself only ever queries `ActualPositionInterval` — it imports nothing from
`MatchLineupAssignment`/formation/rotation modules, so a planned-only assignment with no recorded
interval structurally cannot reach this pipeline at all; this is proven by the absence of any such
import/query (confirmed by reading the full file), not merely asserted.

### 5.2 Coach-declared positions — confirmed, with one investigated, resolved finding

Declared positions appear immediately with zero match evidence (existing coverage); a newly added
test (`effective-position-profile.test.ts`) pins the honest band: a declaration-only position gets
`confidence: "LOW"` (0 appearances) and never `supportBand: "STRONGEST"` on the engine Overview's
map consumes — sparse/no evidence never borrows a fabricated certainty.

**Investigated per this unit's explicit instruction:** `PlayerPositionProfile` (the Manage tab's
declared-position editor) does render every declared position as `supportBand: "STRONGEST"`/
`confidence: "HIGH"`, unconditionally. **Finding: this is a deliberate, correctly-scoped
presentation convention, not a conflation of declaration with evidence-derived confidence.**
Reasons: (1) it is a different tab ("Manage"), rendered through a widget titled "Declared
positions," not "Effective position profile"; (2) it carries its own explicit caption — "Coach
declaration. The Overview tab shows how declared positions and recorded match evidence combine."
— stating directly that this is the raw declaration, and that the blended view lives elsewhere;
(3) the Overview tab's widget, which does blend declaration with evidence, is titled "Effective
position profile" / eyebrow "Position exposure," and computes its support/confidence honestly per
5.1/5.2 above. No code change was made here; no misleading copy or visual semantics survived
inspection, so there is nothing to resolve or hand to another adoption unit.

### 5.3 Support versus confidence — confirmed separate

`PositionEvidenceDot` keeps the two channels structurally separate: hue/size/glow driven only by
`supportBand`, opacity/outline driven only by `confidence` — verified by reading
`SUPPORT_BAND_COLOR`/`SUPPORT_BAND_DIAMETER_PX`/`SUPPORT_BAND_GLOW_BLUR_PX` vs.
`CONFIDENCE_OPACITY`, which never reference each other. `bandForScore()`/`confidenceForAppearances()`
(`effective-position-profile.ts`) are two independent functions over two independent inputs
(raw support score vs. windowed appearance count) — sparse evidence lowers confidence, never
support, and vice versa.

### 5.4 Exact tactical positions — confirmed preserved

`normalizeCanonicalPosition()` (ADR-0154) never collapses a sided exact code onto its unsided
sibling at any stage of this pipeline — re-verified directly in this PR with new regression
coverage (below) proving `LCB`/`RCB` coexist as two distinct profile entries and two distinct
minutes buckets, never merged into `CB`.

### Lifecycle-eligibility defect found and fixed (remediation round, 2026-12-09)

An independent review of this PR's original HEAD (`417fc05d4`) found a real, BLOCKING production
defect the original verification pass missed.

**Root cause.** `getPlayersActualPositionHistory()`/`getPlayerActualPositionHistory()`
(`position-usage-history.ts`) resolved each `ActualPositionInterval`'s match date via a
`db.match.findMany()`/`db.eventMatch.findMany()` select that fetched only `{ id, startsAt }` — it
never read `status` at all. An interval attached to a `CANCELLED` match, or to a match whose
`startsAt` had not yet passed, was therefore admitted into the player's actual-position history
exactly as if it were a genuine completed-or-live appearance. This evidence then fed:

- the effective position profile's support band, confidence, and rank (`effective-position-profile.ts`);
- `determineAutomaticPositionUpdate()`'s automatic primary-position promotion, via
  `evolvePlayerPositionProfile()` (`sync-effective-position.ts`) — meaning sufficiently strong but
  entirely ineligible evidence could, in principle, drive a real, persisted
  `Player.primaryPosition` mutation and `DecisionRecord` the coach never actually earned.

**Why the original verification missed it.** The original pass (5.1 above) correctly confirmed
that *planned* lineup/rotation/suitability data structurally cannot reach this pipeline (no such
query exists in the file) and treated that as the complete answer to "is every source of evidence
here legitimate." It did not separately ask whether an admitted interval's own *match* was itself
a legitimate completed-or-live football event — a different, narrower question that AU-D2's
sibling loader (`get-player-match-history.ts`) had already needed to answer for its own surface
(PR #883's F883-05/07 remediation), but which this unit's own production path had never been
checked against.

**Canonical eligibility policy applied — reused, not invented.** A cancelled match
(`status === "CANCELLED"`), or one whose `startsAt` has not yet passed `now`
(`hasMatchKickedOff()`, `planning-boundary.ts`, unchanged), never contributes actual-position
evidence. This is the exact predicate `get-player-match-history.ts`'s own F883-05 fix already
applies to the Player Detail Matches tab — one lifecycle interpretation, now two consumers, never
a second one invented for this unit.

**Behavior by lifecycle state, explicit:**

| State | Contributes evidence? |
|---|---|
| `SCHEDULED`, `startsAt` in the future | No — excluded (`!hasMatchKickedOff`). |
| `SCHEDULED`, kicked off, live/in-progress, no report yet | **Yes** — a live-reporting interval is a real recorded fact the instant it is created; ADR-0164 makes canonical actual-position evidence independent of report completion. Not "completed," not "reported" — "kicked off" is the eligibility question. |
| `SCHEDULED`, kicked off, report incomplete/done | Yes — unchanged from before this fix (report status was never, and still is not, a precondition). |
| `CANCELLED`, any `startsAt` (including one already in the past) | No — excluded unconditionally; cancellation outranks "has kicked off." |

**Where the fix lives.** `position-usage-history.ts` only — the shared boundary both League and
Event, both the batch and single-player entry points, and every other consumer (the Lineup
editor's traceable-evidence display at `matches/[matchId]/page.tsx`, Match Insights' preparation
summaries at `player-context.ts`) read through. No new database query: `status` was added to the
two existing `Match`/`EventMatch` `select()` calls that already fetch `startsAt` for these exact
ids. Filtering is applied over the complete, already-unconditionally-fetched candidate set before
the final per-player limit — the loader already satisfied the "eligibility before limiting"
invariant PR #883's F883-07 remediation had to retrofit for its sibling loader, since this one
never introduced an oversampling buffer in the first place. A `now: Date` parameter (defaulting
to the real clock) threads through both entry points for deterministic testing;
`getEffectivePlayerPositionProfilesForPlayers()` passes its own existing `now` through rather than
reading a second, independent clock.

**`get-player-match-history.ts` (AU-D2) — unaffected, defense-in-depth confirmed, not removed.**
That loader's own, independent lifecycle filter (F883-05/07) is untouched; it now sits on top of
an already-filtered candidate set from the shared loader, which is idempotent (filtering an
already-eligible set changes nothing) and does not change any of its 34 existing tests' outcomes
— confirmed, not assumed, by re-running them.

**`sync-effective-position.ts` — previously completely untested, now covered.** A new
`sync-effective-position.test.ts` proves `evolvePlayerPositionProfile()` does not promote a
player's primary position from six matches of textbook-strength CB evidence when every one of
those matches is cancelled, with a positive control proving the identical evidence volume *does*
promote when the matches are eligible — proving the negative result comes from the lifecycle
exclusion, not from some unrelated reason the fixture never promotes.

### D01-AGREEING — PASS

Declaration and evidence-derived support agree at the exact-tactical level; the existing UI Lab
component test (`d01-overview-position-evidence/agreeing-positions/__tests__/page.test.tsx`)
already mounts the real production `PlayerPositionMapWidget` and `PlayerPositionProfile` directly
(fixture-safe, not a reimplementation) and passes. No duplicate position identity through canonical
aliases (existing + new regression coverage, below).

### D01-DIVERGING — PASS

A new regression test (`player-detail-production-adapter.test.ts`) constructs a representative
divergence: evidence ranks `RB` above the declared primary `CB`, with no real
`POSITION_PROFILE_EVOLUTION` `DecisionRecord` present. Confirmed: the Current story selector never
fabricates a "position updated" headline in this state (`buildPositionEvolutionStorySource()` only
ever reads a real, verified-current `DecisionRecord` — there is structurally no path for it to
assert a change that did not happen); both the declared position (`CB`, `coachDeclared: true`) and
the stronger evidence-derived position (`RB`) remain fully present and inspectable in the position
map, neither suppressed nor silently overridden. No coach-approval action is fabricated: no
Accept/Reject control for a primary-position proposal exists anywhere in production Player Detail
today (confirmed by inspection — that capability is `AU-A10`/`AU-D3`, correctly unimplemented).
Conflicting/insufficient evidence is not presented as settled consensus — support and confidence
remain two separate, honestly-computed signals per 5.3 above.

**One pre-existing, disclosed note (not a defect):** `determineAutomaticPositionUpdate()`'s
automatic primary-position write (ADR-0139) remains live in production today — ADR-0160 is a
recorded policy decision requiring coach approval for primary-position changes, but explicitly
"does not itself change any schema, write path, or service behavior" until its own separate
implementation unit (`AU-A10`/`AU-D3`) lands.

> **Remediation correction (2026-12-09):** the claim "this PR did not touch, and is not the right
> unit to touch, `sync-effective-position.ts`" is no longer accurate — see "Lifecycle-eligibility
> defect found and fixed" above. `sync-effective-position.ts` itself was not edited, but its only
> evidence input (`getPlayerActualPositionHistory()`) was corrected, and the orchestrator is now
> covered by `sync-effective-position.test.ts` for the first time. This remains squarely inside
> AU-D1a's own bound (correcting the evidence a unit already reads, not implementing ADR-0160's
> approval workflow, which `AU-A10`/`AU-D3` still owns untouched).

### 7. Production adapter — confirmed

`buildPositionMapEntries()` discards nothing with legitimate support (`computeEffectivePlayerPositionProfile()`
already filters `rawScore > 0` before this adapter runs); an unknown/unsupported position code is
filtered downstream by `positionCodeToPoint()` (`TouchlinePositionMap`), never rendered as a
misleading dot; rank/support/confidence/label stay attached to the same `TouchlinePositionMapEntry`
object throughout (no re-keying); ordering is deterministic (`computeEffectivePlayerPositionProfile()`
sorts by `rawScore` with no equal-score tiebreak ambiguity observed in testing); sparse evidence
produces an honest `LOW` confidence (5.2); player/organisation boundaries are enforced at every
query in the chain (new regression coverage, below); no UI component derives an independent
position ranking (5.1).

### 8. Responsive and accessibility verification

A dedicated component test was added for the production `PlayerPositionMapWidget`/
`TouchlinePositionMap` pairing — previously covered only indirectly through the D01 UI Lab fixture
mount, never directly. Covers both `layout` modes (`default`: Player Detail; `compact`: Players
Overview inspector, same renderer, confirming no shared-component regression for a surface outside
this unit's own scope): accessible names combining label/rank/support/confidence; pointer and
keyboard-only selection (Tab + Enter) toggling `aria-pressed` and revealing/hiding the
support/confidence description; the honest empty state (no placeholder dot, explicit "No position
evidence recorded yet." message, zero interactive buttons) when a player has no legitimate
support. Desktop/mobile/narrow-viewport layout and dark/light theme rendering were not
independently re-captured in this PR (CSS-variable-token-driven, theme-agnostic at the DOM/
accessibility level the new test asserts, and already covered pixel-wise by the approved D01 UI
Lab golden captures this PR does not touch) — no Playwright suite exists today for the real
production Player Detail page at all (confirmed: no spec under `e2e/` references it), a pre-existing
gap across the whole page, not specific to position evidence or to this unit.

### Tests

New/extended, all passing, all against real production code (not fixture-only):

- `src/components/touchline/player/__tests__/player-position-map-widget.test.tsx` (new, 7 tests) —
  accessible names, keyboard/pointer selection and its visible/ARIA state, honest empty state, both
  layout modes.
- `src/lib/player-development/__tests__/effective-position-profile.test.ts` (+1) — declaration-only
  honesty (no fabricated `STRONGEST`/`HIGH`).
- `src/lib/player-development/__tests__/get-effective-position-profile.test.ts` (+2) — `LCB`/`RCB`
  distinctness through the full batched pipeline; wrong-organisation disclosure.
- `src/lib/player-development/__tests__/position-usage-history.test.ts` (+2) — `LCB`/`RCB`
  distinctness at the minutes-aggregation layer; wrong-organisation disclosure.
- `src/lib/player-development/__tests__/position-experience-signals.test.ts` (+1) —
  wrong-organisation disclosure.
- `src/lib/touchline/presentation/__tests__/player-detail-production-adapter.test.ts` (+1) —
  D01-DIVERGING: no fabricated position-change claim absent a real `DecisionRecord`.

All pre-existing tests in every touched file pass unmodified (original round). Full `npm test`
(both vitest configs), original round: 878 test files, 8879 tests, zero failures.

**Verified as structurally out of reach for this pipeline (not additionally DB-tested):** a
planned-lineup-only assignment (`MatchLineupAssignment`, no corresponding `ActualPositionInterval`)
cannot contribute position evidence, because `getPlayersActualPositionHistory()` has no import of,
or query against, any lineup/rotation/suitability table at all — confirmed by reading the complete
file. Building a full `MatchLineup`/`FormationSlot`/`MatchLineupAssignment` fixture solely to
exercise a query path that does not exist would not strengthen this guarantee beyond what the
existing type-level regression (`effective-position-profile.test.ts`: "MatchPositionEvidence
carries only actual position/minutes — no planned or suitability concept exists in the type") and
this file-level inspection already establish. (Unaffected by the remediation round below — this
finding was, and remains, correct.)

**Remediation round tests (2026-12-09), additional to the above, all real-DB/real-component, none
mocking the effective-profile service itself:**

- `src/lib/player-development/__tests__/position-usage-history.test.ts` (+10) — a new nested
  `describe("lifecycle eligibility (Gate G AU-D1a)")`: cancelled League match excluded; future
  League match excluded; past League match retained; an in-progress (kicked off, unreported)
  League match retained; a cancelled match whose kickoff has already passed stays excluded
  (cancellation outranks "has kicked off"); cancelled Event match excluded; future Event match
  excluded; past Event match retained; the single-player loader applies the same rule as the
  batch loader; and the F883-07-style "eligible match still fills a tight limit despite several
  newer ineligible ones" case (4 fresh matches, `limit: 1`).
- `src/lib/player-development/__tests__/get-effective-position-profile.test.ts` (+1) — passes the
  real, unmocked corrected loader's output through the real `buildPositionMapEntries()`: a
  cancelled match's strong CB evidence produces neither a `CB` profile entry nor a `CB` position
  dot; the player's actual declared primary is unaffected either way.
- `src/lib/player-development/__tests__/sync-effective-position.test.ts` (new file, 2 tests) —
  `evolvePlayerPositionProfile()` does not promote from six cancelled matches of textbook-strength
  CB evidence (no `Player.primaryPosition` mutation, zero `DecisionRecord` rows created); a
  positive control proves the identical evidence volume does promote when the matches are
  eligible, confirming the negative result is caused by the lifecycle exclusion.

All pre-existing tests in every file this round touched — including `get-player-match-history.test.ts`'s
full 34-test suite (AU-D2, confirmed unaffected, defense-in-depth) — pass unmodified. Full
`npm test` (both vitest configs) after merging PR #889's governance fix into this branch: 879 test
files, 8898 tests, zero failures (includes #889's own 6 new `classify.test.ts` cases). `npx tsc
--noEmit` clean; `npm run lint` clean (3 pre-existing, unrelated warnings in
`compute-plan-integrity.ts`); `npm run docs:check`/`npm run terminology:check` clean.

### Classification

> **Remediation correction (2026-12-09):** the claim below ("verification-only... no production
> code changed") was accurate for the original commit and is preserved as the record of that
> commit's own scope. **It is no longer accurate as of this PR's current HEAD** — see
> "Lifecycle-eligibility defect found and fixed" above for the real production fix this
> remediation round added.

Original record (now superseded by the remediation round above): verification-only, re-confirming
`ALREADY_CONFORMANT` end-to-end for the exact-tactical mount. No production defect found; no
production code changed. No new ADR required; no schema change; no new Server Action.

**Current, accurate classification:** this unit is **partially corrective**, not purely
verification-only. The exact-tactical presentation/blending model itself was, and remains,
`ALREADY_CONFORMANT` (5.1–5.4 above). A real, blocking production defect was found and fixed in
the evidence this model consumes (`position-usage-history.ts`), with a defense-in-depth
consequence in `sync-effective-position.ts`'s automatic-evolution path that received test
coverage for the first time. No new ADR required (the fix implements ADR-0164/ADR-0139's own
already-decided eligibility boundary, never invents a new lifecycle interpretation); no schema
change; no new Server Action; no change to `determineAutomaticPositionUpdate()`'s hysteresis logic
itself.

### Visual Authority

**Governance finding during this PR's independent review, 2026-12-09:** the live `Visual
Authority Gate` check reported `failure`/`INVALID` on this PR's original HEAD (`417fc05d4`) —
`"A01: Historical manifest approval ... no longer matches the current visual-content fingerprint
... A02: ..."` — even though every other required check passed and this PR's diff touched no file
either scenario names as a production owner. Root-caused, not assumed: `classify()`
(`scripts/visual-authority/classify.mjs`) matched the new
`src/components/touchline/player/__tests__/player-position-map-widget.test.tsx` test file against
the broad `src/components/touchline/` prefix, with no exclusion for test files (a sibling helper,
`isTestFile()`, already existed for exactly this question but was never wired into `classify()`
itself). That false `applicable: true` made `resolve-approval.mjs`'s `unscopedScenarioIds()` fall
back to evaluating the entire scenario registry (a test file is never any scenario's own
`componentOwners` entry, so nothing matched, triggering the deliberate "fall back to everything"
branch meant for genuinely unscoped infrastructure changes) — surfacing `A01`/`A02`'s unrelated,
pre-existing staleness on a PR that never touched either scenario's own files.

**Disposition — fixed via a separate, narrowly-scoped governance PR, per this unit's own
instruction not to bypass the gate or fix it only inside this PR's own branch** (the gate's workflow
always checks out `scripts/visual-authority` from a literal `ref: main`, by design, so a fix
committed only on this PR's branch would have no effect on this PR's own evaluation):
[PR #889](https://github.com/lagebj/matchboard/pull/889) excludes test files from `classify()`'s
applicability matching, with 6 new regression tests proving both the exclusion (a test file alone
is not applicable) and that it never swallows a real change (a production file remains applicable
alongside its own test file). Sequenced ahead of this PR per the repository's sequential-PR
delivery discipline. **Merged** 2026-12-09 — `main` now carries the fix; this branch has merged
`main` back in (so the `ARR-0058` link below resolves from this branch too), and this PR's own
gate will report its real, corrected result on its next push.

**A second, deeper finding was disclosed, not fixed, during the same investigation:** `run-gate.mjs`'s
scenario fingerprint computation and `status-report.mjs`'s own, separate fingerprint computation
can disagree for the identical scenario at the identical commit (confirmed: the live gate reported
`A01`/`A02` `STALE` while `npm run visual-authority:status -- --gate A` against the same commit
reported both `APPROVED`). Recorded as
[ARR-0058](../../arr/0058-visual-authority-fingerprint-has-two-divergent-implementations.md) —
architectural residue (two competing implementations of the same fact), not fixed here, per the
explicit "minimum safe classification correction" scope PR #889 was bounded to. Fixing #889 alone
is sufficient to unblock this PR, because `classify()` now reports `applicable: false` for this
PR's actual diff before any fingerprint is ever computed — ARR-0058's defect would only resurface
for a future PR whose diff genuinely causes `A01`/`A02` (or another pre-scoped-export scenario) to
be evaluated.

**Actual effective state for this PR:** `NOT_APPLICABLE` — this PR touches no
`src/components/touchline/**`, `src/components/matches/match-detail/**`, `src/app/dev/ui-lab/**`,
`src/app/touchline.css`, `candidate_manifest.json`, or `capture-attestation.json` *production*
file; its one touchline-prefixed file is the test file the #889 fix excludes. The 14-role
`ProfileRoleSummary`/`collapseTacticalToProfile` directional design (`OWNER_APPROVED*`,
`GATE-D-W1-D01-AGREEING`/`-DIVERGING`) remains entirely out of this PR's scope either way — its
design authority is unaffected by this PR.

### Remaining limitations

- `AU-D1b` (consolidated 14-role profile share), `AU-A4` (flat-profile position-map rendering
  mode), `AU-A5` (14-role profile editor vocabulary), and `AU-A10`/`AU-D3` (coach-approved
  primary-position proposals) are all confirmed still unimplemented in production — this PR does
  not start any of them.
- `determineAutomaticPositionUpdate()`'s automatic primary-position write remains live pending
  `AU-A10`/`AU-D3`'s implementation of ADR-0160 — disclosed above, not a defect of this unit; this
  remediation round corrected the *evidence* that write reads, not the authorization policy around
  the write itself.
- No production Playwright coverage exists for Player Detail's Overview tab at all (pre-existing,
  whole-page gap).
- [ARR-0058](../../arr/0058-visual-authority-fingerprint-has-two-divergent-implementations.md) —
  the Visual Authority fingerprint-algorithm divergence, disclosed above — remains open, tracked
  separately, not fixed by this PR or by #889.

**Recommended next G1 unit:** per `DEPENDENCY_GRAPH.md`, the remaining Gate F G1 units are
unstarted; this record does not pick the next one.

## `AU-A8` — Assistant Coach presentation/activation parity (A05, A08)

**Status (2026-12-10 reconciliation, from AU-D6a):** `MERGED` as [#891](https://github.com/lagebj/matchboard/pull/891) @ `0305bbdd5cd5e814bcbce286732d6a21b8737443`, merged December 9, 2026. This reconciliation only updates the status to reflect the merge that has since happened (mirroring the same correction already applied to `AU-A2`/`AU-D2`/`AU-D5`/`AU-A1`/`AU-D1a` above); it adds no new verification claim beyond what the PR's own record (below) already stated. Every limitation this unit disclosed remains open and unresolved: issue #890 (concurrent-promote race), issue #845 (evidence-source inspection, owned by AU-D6b), issue #846 (distinct AI availability states, owned by AU-D6b), the missing authenticated browser-level Development-tab verification, and the audit-metadata-omission note in §8.2. None of these are claimed fixed by this reconciliation or by `AU-D6a` below.

**Gate F classification:** `ALREADY_CONFORMANT`, per F881-01's independent-review correction
(2026-12-07): the original "needs a props-injection seam" claim was factually wrong —
`AssistantCoachHypothesisPanel` already took `hypotheses` as a prop (never self-fetched) plus an
optional `actions` override, added during Gate C W3 remediation. Gate F's classification and
F881-01's correction are preserved unchanged by this record.

**This unit's finding, stated precisely:** this review confirms the existing activation, loader,
presentation, injection-seam, and normal sequential action paths — re-verified end-to-end against
the real database and real Server Actions, not only by re-reading the component's props. It also
identifies an unresolved concurrent-mutation defect ([issue #890](https://github.com/lagebj/matchboard/issues/890),
§8.3 below), which means this unit cannot claim complete mutation integrity for Promote. Gate F's
`ALREADY_CONFORMANT` classification is not rewritten retroactively — issue #890 is a limitation
discovered during this review, recorded here and tracked separately, not a reopening of Gate F's
own historical assessment.

### Real production path traced end-to-end

`getOrganisationAiSettings()`/`isAiCapabilityEnabled()` (`organisation-ai-settings.ts`) →
`getPlayerAssistantCoachHypotheses()` (`player-assistant-coach-hypotheses.ts`, queries
`AssistantCoachHypothesis`/`AssistantCoachRun` directly) → `players/[playerId]/page.tsx`'s
`DevelopmentTab` (lines 364/380/468 on current `main` — the contract's cited "378/466" is stale by
two lines from unrelated intervening edits, confirmed by direct reading, not treated as a
discrepancy) → `AssistantCoachHypothesisPanel` (no `actions` override in production) →
`confirmAssistantCoachHypothesisAction()`/`dismissAssistantCoachHypothesisAction()`
(`assistant-coach-actions.ts`) → `createThread()`/`addObservation()`
(`planned-rotation/development-thread.ts`) for promotion, or a direct state update for dismissal.
Every link is real; the panel is mounted on the **Development** tab, not Overview.

### 5. Activation behavior — confirmed, one real gap found at the test-coverage level only

All four disabled conditions (master switch off, no active connection, capability disabled,
connection not `READY`) collapse to the loader's own single `[]` return — confirmed as four
**independently tested** database states (new tests below), not merely inferred from "no settings
row exists at all" (the only case the pre-existing test covered). No reserved empty space: the
panel's `if (hypotheses.length === 0) return null` means zero DOM either way. No AI configuration
or provider detail is exposed — the loader returns only `PlayerAssistantCoachHypothesis[]`, never
settings/connection fields, to the page.

**5.4 Provider failure — confirmed structurally impossible to corrupt deterministic data.** The
page's own loader never calls an AI provider; it only reads already-persisted
`AssistantCoachHypothesis`/`AssistantCoachRun` rows. All real provider calls happen in the
background job runner (`src/lib/ai/jobs/runner.ts`'s `processAssistantCoachJob`), which on any
failure (`handleFailure`/`markJobFailed`) never creates a `SUCCEEDED` run or any hypothesis row at
all — the page loader then sees the same "no current hypothesis" state it would for "AI has never
run for this player," never a fabricated success or a thrown error that could take down the
`Promise.all` alongside deterministic Development-tab data (`db.developmentThread.findMany()`,
`getPlayerDevelopmentCycleInsight()`).

**5.3 Enabled but no useful hypothesis — confirmed unresolved, correctly left to AU-D6b.** The
loader returns a bare `[]` for every one of: zero-hypothesis successful run, fully-resolved
hypotheses, never-run, superseded run, and disabled capability — no discriminated-union status
exists to distinguish them, matching the approved A05-unavailable/A08-on-no-insight design gap the
Gate A W4 candidate's own `visual_vs_current/A05_A08.md` already discloses. **Not implemented
here** — issue #846 (OFF/EMPTY/ERROR/STALE collapse) already tracks exactly this, owned by AU-D6b.

### 5.2 Loader correctness — confirmed, superseded-run exclusion mechanism verified directly

`persistSuccessfulAssistantCoachRun()` (`src/lib/ai/jobs/runner.ts`) marks every prior `SUCCEEDED`
run for the player `SUPERSEDED` inside the same transaction that creates the new run and its
hypotheses — the loader's `run: { status: "SUCCEEDED" }` filter therefore excludes a superseded
run's hypotheses automatically, even though their own `state` column is untouched (still `ACTIVE`)
by the supersession write. Confirmed by direct reading of the write path, not assumed from the
read path alone. `displayOrder` is the creation-order array index — stable, never re-derived.

### 6. Evidence-source labelling — inspected, no defect found

`EVIDENCE_REF_KIND_LABEL` (`assistant-coach-hypothesis-panel.tsx`) maps every one of
`EvidenceRef.kind`'s seven values to its own distinct, honest label (e.g. `HUMAN_ASSESSMENT` →
"coach assessment", `ACTUAL_POSITION_INTERVAL` → "actual position record") — no two kinds collapse
to the same text, and an explicit `ref.label` always wins over the kind-derived fallback. This is
the specific "kind-vs-provenance" defect class AU-D6b's own entry disclosed as found-and-fixed only
inside a UI Lab candidate, not yet verified against real production surfaces — **this unit
performs exactly that verification for this one real surface and finds no bug here.** New
regression tests (below) pin both the per-kind fallback labels and the explicit-label precedence
down directly, so a future accidental regression (e.g. two kinds sharing a label, or the fallback
order flipping) fails a real test. Issue #845 (navigable source inspection) remains untouched —
out of this unit's bound.

### 7. Injection seam — confirmed fully exclusive both ways

New regression tests prove the fixture-mode path (`actions` override) never calls the real,
mocked `confirmAssistantCoachHypothesisAction`/`dismissAssistantCoachHypothesisAction` module
functions, in either direction (confirm override never triggers dismiss, and vice versa), and that
a fixture action's own reported failure surfaces honestly (error shown, card stays available,
production mocks never invoked). Production itself passes no `actions` override at either call
site — confirmed directly in `page.tsx`.

### 8. Promote and Dismiss — confirmed correct for the normal and sequential paths; concurrent mutation integrity is NOT established

**8.1 Promote — confirmed for every property that does not require concurrency, not "fully
confirmed" without qualification:**

**Verified:**
- Authentication (`requirePageActorContext`) and authorization (`requireMutationRole`).
- Organisation isolation (`organisationId: ctx.organisationId` in the same `where`, so a cross-org
  id is indistinguishable from "not found" — confirmed by a new test, not just by reading the
  query).
- Input validation (focus 1–200 chars, trimmed).
- Explicit coach confirmation (no automatic call anywhere in the component).
- `DevelopmentThread` creation.
- Development observation creation.
- Provenance retention (`"Promoted from an Assistant Coach hypothesis."` verbatim in both the
  thread's `rationale` and the observation's `context`).
- Persisted `PROMOTED` state.
- `DevelopmentThread` linkage (`promotedDevelopmentThreadId`).
- Audit invocation (`logSecurityEvent`, already present — see §8.2's precision note on what the
  resulting log line actually contains).
- Page revalidation (`revalidatePath`).
- Sequential duplicate-action rejection (an already-promoted or already-dismissed hypothesis
  correctly refuses a second action — new tests, §8.3).

**Not conformant — see §8.3:**
- Atomicity across concurrent Promote requests.
- Exactly-once creation of authoritative development records under concurrent requests.
- Safe handling of competing Promote/Dismiss requests arriving concurrently.

The sequential tests above establish correctness of the normal, one-request-at-a-time path. They
do not, and cannot, establish concurrency safety — that is a different property, verified (and
found wanting) separately in §8.3.

**8.2 Dismiss — one real gap found and fixed.** Every other checklist point was already correct
(auth, role, org isolation, `ACTIVE`-state requirement, transition to `DISMISSED`, no
`DevelopmentThread`/observation created, revalidation). **The audit point was not**:
`dismissAssistantCoachHypothesisAction()` created no `logSecurityEvent` call at all, unlike its
sibling `dismissAiInsightAction()` (`ai-insight-actions.ts`), which does, for the identical kind of
decision (a coach dismissing AI-surfaced content). This PR adds the missing `logSecurityEvent`
call, mirroring the sibling's exact shape (`category: "mutation"`, `action:
"dismiss_assistant_coach_hypothesis"`, `resource: "assistant_coach_hypothesis"`), and a new
`SecurityEventAction` union member for it.

**Precision on what is actually verified here:** the new test asserts the exact object passed to
`logSecurityEvent()` (via a mocked import), proving dismissal now *invokes* the audit logger with
the right actor, tenant, action, resource, resource id, and result. It does not prove, and does
not claim, durable persistence or downstream delivery of that call. Separately, by direct reading
of `formatSecurityEvent()` (`audit-log.ts`): the formatted log line it actually produces includes
`category`, `action`, `result`, `actor`, `tenant`, `resource`, `resourceId`, and `reason` — it does
**not** serialize `metadata` at all. The `metadata: { playerId }` this PR passes to both the
Promote and Dismiss calls is therefore present in the function-call arguments (and in the test's
assertion), but absent from the formatted `console.info`/`console.warn` output a real log
aggregator would actually see. This is a pre-existing property of the shared formatter, not
something this PR introduces or regresses — `confirmAssistantCoachHypothesisAction()`'s own
pre-existing audit call has the identical gap for its `metadata: { playerId, developmentThreadId }`.
Not fixed here (the brief for this unit does not authorize modifying the shared formatter); stated
plainly so the audit-logging claim above is not overread as "every field passed to
`logSecurityEvent()` reaches the produced log."

**8.3 Repeated and conflicting actions — confirmed correct for sequential cases, one real
concurrency defect found, confirmed empirically, and disclosed (not fixed).** Sequential
re-promotion of an already-promoted hypothesis, dismissal of an already-promoted hypothesis, and
promotion of an already-dismissed hypothesis are all correctly refused (new tests). **Concurrent**
requests are not: two simultaneous `confirmAssistantCoachHypothesisAction()` calls against the same
`ACTIVE` hypothesis can both pass the `state: "ACTIVE"` read before either write commits —
**empirically reproduced** in this PR's working tree (both calls returned `{ success: true }`, two
`DevelopmentThread` rows created for one hypothesis) before being recorded as a disclosed,
`.skip`'d regression test and filed as
[issue #890](https://github.com/lagebj/matchboard/issues/890). **Why not fixed directly:** the
natural atomic-claim fix (`updateMany` guard before calling `createThread()`) would leave an
orphaned `PROMOTED` hypothesis with no linked thread if thread creation fails afterward, unless the
whole sequence runs in one `db.$transaction()` — but `createThread()`/`addObservation()`
(`planned-rotation/development-thread.ts`) hard-code the module-level `db` client with no
injectable transaction parameter, used by other callers across the codebase. Fixing this correctly
requires changing those shared functions' signatures — explicitly out of this unit's bound ("do not
silently expand AU-A8 into an Assistant Coach domain rewrite"). Tracked, not silently expanded into.

### 9. A05/A08 scenario conformance matrix

| Scenario | Required verification | Verdict | Evidence |
|---|---|---|---|
| `A05-disabled` | AI disabled without a reserved hypothesis panel | **PASS** | `getPlayerAssistantCoachHypotheses()` returns `[]` for all 4 disabled sub-cases (new tests); panel renders nothing (`return null`), zero reserved DOM (existing + new tests). |
| `A05-enabled-with-pattern` | Visible hypothesis with uncertainty, evidence, explicit coach decision | **PASS** | Real loader → real panel → real actions, all verified end-to-end; uncertainty label, evidence-ref labels (new tests), explicit "AI hypothesis, not a confirmed fact" copy (existing test), no automatic mutation (existing + new tests). |
| `A05-enabled-without-pattern` | Distinguish current absence from the approved no-pattern explanation | **PARTIAL** | Confirmed: production genuinely cannot distinguish "ran, found nothing" from "off" today (both render nothing) — correctly deferred to AU-D6b/issue #846, not fabricated here. |
| `A05-unavailable` | Identify current failure behavior and the missing directional status presentation | **PARTIAL** | Confirmed: no AI-failure branch exists in the real panel; confirmed structurally impossible for a provider failure to reach page render at all (§5.4) — the "unavailable" *presentation* gap is real and deferred to AU-D6b, the *safety* property (deterministic data never compromised) is fully conformant. |
| `A08-off` | AI-disabled state does not affect deterministic facts | **PASS** | `Promise.all` siblings (`developmentThread.findMany`, `getPlayerDevelopmentCycleInsight`) have no dependency on the Assistant Coach loader's result; confirmed by reading `DevelopmentTab`'s composition directly. |
| `A08-on-strong-pattern` | Real hypothesis appears and requires human action | **PASS** | Same evidence as `A05-enabled-with-pattern`; promote/dismiss require an explicit click, never automatic (existing + new tests). |
| `A08-on-no-insight` | No fabricated insight; record whether a distinct no-insight state actually exists | **PARTIAL** | Confirmed: production never fabricates a hypothesis when none exists. Confirmed: production does not distinguish a successful-but-empty run from the disabled/unavailable state — both render nothing. Distinct presentation remains owned by AU-D6b, issue #846. |

Verdict rule, applied consistently across every row above: **PASS** means the full relevant
production behavior conforms to the approved scenario; **PARTIAL** means production satisfies
some of the scenario's requirements but has a material, disclosed difference from the approved
design; **FAIL** means the required existing behavior does not work. No scenario is marked `PASS`
on the basis of a UI Lab fixture; every verdict above cites real production code, a real
database-backed test, or a real component test against the unmodified production component.

### 10. Regression tests

All real, none fixture-only, all passing:

- `src/lib/ai/presentation/__tests__/player-assistant-coach-hypotheses.test.ts` (+7): master
  switch off, no active connection, capability disabled, connection not `READY` (each as its own
  distinct database state); `PROMOTED`-exclusion; cross-organisation isolation; cross-player
  isolation within the same organisation.
- `src/components/ai/__tests__/assistant-coach-hypothesis-panel.test.tsx` (+5): fixture `actions`
  override used exclusively for confirm, and for dismiss, in each case proving the real mocked
  Server Actions are never called; a fixture action's own failure leaves the card usable without a
  false success; per-kind evidence-ref label rendering (supporting and contradicting); explicit
  `label` precedence over the kind-derived fallback.
- `src/app/(app)/o/[orgSlug]/players/[playerId]/__tests__/assistant-coach-actions.test.ts` (+7,
  +1 `.skip`): audited promotion and dismissal (asserting the real `logSecurityEvent` call shape);
  an already-promoted hypothesis cannot be dismissed; an already-dismissed hypothesis cannot be
  promoted; cross-organisation hypothesis access refused for both actions; insufficient mutation
  role rejected before touching the mutation, for both actions; the disclosed concurrent-promote
  race (issue #890), `.skip`'d so it documents the exact fix target without failing CI on a known,
  tracked, not-yet-fixed defect.

All pre-existing tests in every touched file pass unmodified. Full `npm test` (both vitest
configs): 879 test files, 8917 tests, 1 skipped (the disclosed race), zero failures. `npx tsc
--noEmit` clean; `npm run lint` clean (3 pre-existing, unrelated warnings); `npm run docs:check`/
`npm run terminology:check` clean; `npm run policy:verify` passes (arm64 `DRIFT` is the expected
ARR-0037 advisory).

### 11. Responsive and accessibility verification

**Verified, by component tests and source inspection (jsdom, not a real browser):**
- Native semantic controls: a real `<button>` element for Promote/Dismiss (via `TouchlineButton`'s
  default `as="button"`, confirmed by reading the component — no `as` override is ever passed
  here), a real `<label htmlFor>`/`<input id>` pairing for the focus field.
- Accessible role and label queries resolve (`getByRole("button", ...)`, `getByLabelText(...)`
  succeed in this PR's new and existing tests, which fails if the underlying semantics are wrong).
- Focus-input association (the `<label>`/`<input>` pairing above).
- Disabled-state logic (`disabled={isPending || focus.trim().length === 0}`, exercised directly).
- Action feedback rendering (an error message appears and the card stays mounted after a failed
  action — existing + new tests).
- CSS-token usage for all styling (`var(--text-muted)`, `var(--tl-widget)`, etc.) — confirmed by
  reading the component; no hardcoded color values exist to break under a theme switch.

**Not independently verified — disclosed, not inferred from the above:**
- Real-browser keyboard navigation (Tab order, Enter/Space activation) — jsdom's accessible-role
  resolution shows the markup *is* a real `<button>`/`<label>` pair, which is a necessary
  precondition for correct keyboard behavior, but is not itself a browser-level keyboard-interaction
  test.
- Visible focus indication in either theme.
- Screen-reader announcement behavior.
- Responsive layout at 320px, mobile, tablet, and desktop widths.
- Dark/light visual rendering of the live, authenticated Player Detail Development tab.
- Full-page navigation to/through the real, authenticated route.

CSS-token usage is evidence the component does not hardcode colors that would visibly break under
a theme switch; it is not evidence that the resulting rendered layout is itself correct at every
width or in every theme — those are two different claims, and only the first is established here.

No Playwright spec exercises this route at all today (confirmed: `e2e/mobile-critical.spec.ts`
reaches Player Detail's Manage tab only; no spec references the Development tab or Assistant
Coach) — the same pre-existing, whole-page Playwright gap AU-D1a's record already disclosed for
the Overview tab. This PR does not add a new browser-level Playwright suite for this component —
judged disproportionate to this verification unit's own bound. No screenshot or other visual
evidence is attached for this unit, because none was actually captured. If a future unit wants
real-browser coverage here, it needs seeded `OrganisationAiSettings`/`AiProviderConnection`/
`AssistantCoachRun` fixtures plus authenticated Test-slot access — not a new finding, the same gap
class as every other Gate G unit's own Playwright disclosure so far.

### 12. Separation from AU-D6a and AU-D6b — preserved

This PR does not mark AU-D6a (Gate D W2's own development-hypothesis/cross-source-synthesis
scenarios, D03/D06) independently complete — it verifies the identical shared component from a
different adoption unit's own scenario set (A05/A08), per `PRODUCTION_ADOPTION_MATRIX.md`'s
explicit "adoption units share components, not completion status" framing. AU-D6b's two tracked
gaps (issue #845: navigable evidence-source inspection; issue #846: distinct OFF/EMPTY/ERROR/STALE
presentation) remain untouched and unimplemented — this PR's §6 finding ("no kind-vs-provenance
labelling bug on this surface") is new evidence toward AU-D6b's own eventual acceptance, not a
substitute for it.

### Classification

`ALREADY_CONFORMANT` (Gate F's original classification, preserved unchanged) for the real
production implementation this unit targets. This review's own, more precise summary:

**Confirmed:**
- Existing production activation wiring (all four AI-disabled conditions, independently tested).
- The real hypothesis loader, including superseded-run exclusion.
- The existing presentation and action-injection seam (fully exclusive both ways).
- The sequential Promote/Dismiss workflow (not the concurrent case — see below).
- Authorization and tenant isolation on both Server Actions.
- Correct, non-colliding evidence-source labels.
- The newly added Dismiss audit invocation (with the precision on its formatted output stated in
  §8.2).

**Incomplete or independently tracked — not claimed as conformant:**
- Concurrent mutation safety for Promote/Dismiss: [issue #890](https://github.com/lagebj/matchboard/issues/890),
  disclosed and reproduced in §8.3, not fixed here.
- Navigable evidence-source inspection: issue #845, owned by AU-D6b.
- Distinct AI availability/insufficiency presentation states (A05-enabled-without-pattern,
  A05-unavailable, A08-on-no-insight's "distinct state" half): issue #846, owned by AU-D6b.
- Production browser-level responsive and accessibility verification (§11) — not independently
  established by this PR, disclosed rather than inferred from component-level evidence.
- Serialized audit metadata beyond what `formatSecurityEvent()`'s current output actually
  contains (§8.2).

**Two small, directly-related production fixes added** (Dismiss audit logging; a new
`SecurityEventAction` union member) — neither a schema change, a new capability, nor a new
authorization rule. No further production-code change was made or is required within this unit's
own bound; the remaining items above are either independently tracked defects or presentation gaps
correctly owned by a different adoption unit.

### Visual Authority

`NOT_APPLICABLE` — this PR touches no `src/components/touchline/**`, `src/components/matches/
match-detail/**`, `src/app/dev/ui-lab/**`, `src/app/touchline.css`, or manifest/attestation file.
`src/components/ai/` is outside every `classify.mjs` applicable prefix regardless of PR #889's
fix — confirmed directly against `APPLICABLE_PREFIXES`.

### Remaining limitations

- A05-enabled-without-pattern, A05-unavailable, and A08-on-no-insight's "distinct state" behavior
  remains unimplemented in production — owned by AU-D6b (issue #846), not started here.
- Issue #845 (navigable evidence-source inspection) remains open, owned by AU-D6b.
- Issue #890 (concurrent-promote race, disclosed above) remains open, not fixed.
- No production Playwright coverage exists for Player Detail's Development tab / Assistant Coach
  region at all today — a pre-existing, whole-page gap, not introduced or closed by this PR.
- `formatSecurityEvent()`'s output does not include `metadata` (§8.2) — a pre-existing property
  of the shared formatter, not introduced by this PR, not fixed here.

**Recommended next G1 unit:** per `DEPENDENCY_GRAPH.md`, the remaining Gate F G1 units are
unstarted; this record does not pick the next one.

## `AU-D6a` — Assistant Coach development-hypothesis & cross-source synthesis panel (D03-*, D06-*)

**Status (2026-12-10 reconciliation, from AU-E1):** `MERGED` as [#892](https://github.com/lagebj/matchboard/pull/892) @ `7da5702754664299f7b24d7c897a08aedd0e0e7a`, merged December 10, 2026. The line below previously read `IMPLEMENTED_AWAITING_REVIEW` because it was written in that same PR, before merge — this reconciliation only updates the status to reflect the merge that has since happened (mirroring the same correction already applied to `AU-A2`/`AU-D2`/`AU-D5` above); it adds no new verification claim beyond what the PR's own record (below) already stated, and does not alter any of its conformance findings, unresolved limitations, or independently tracked issues.

**Status:** `MERGED` — PR [#892](https://github.com/lagebj/matchboard/pull/892) @
`7da5702754664299f7b24d7c897a08aedd0e0e7a`, merged December 10, 2026. (This line previously read
`IMPLEMENTED_AWAITING_REVIEW` from before the merge; corrected here to agree with the top-level
status table above, per the AU-E1 remediation round. No technical verdict, finding, or disclosed
limitation below is altered by this correction.)

**Gate F classification:** `ALREADY_CONFORMANT` (`PRODUCTION_ADOPTION_MATRIX.md`,
`PRODUCTION_CONTRACTS.md`): "Core panel (`assistant-coach-hypothesis-panel.tsx`) real, unmodified,
reused directly." `AU-A8` (PR #891, merged) already re-verified this exact shared component's
activation, loader, presentation, injection-seam, and sequential Promote/Dismiss path from its own
scenario set (A05/A08). **This unit does not re-verify that component again** — per
`PRODUCTION_ADOPTION_MATRIX.md`'s own "adoption units share components, not completion status"
framing, AU-D6a instead verifies what AU-A8 did not: the real development-evidence *context*
pipeline underneath the panel (`buildAssistantCoachContext()` → the job runner's Assistant Coach
branch → persistence → the loader), and the specific D03/D06 cross-source-synthesis and
development-hypothesis scenario requirements AU-A8's own A05/A08 scenarios do not cover.

**Remediation round (2026-12-10, independent review of this PR's original HEAD):** that review
found two real, previously undisclosed production defects this unit's own first-pass verification
missed, plus three test-fidelity gaps in the new regression coverage and one scenario-matrix
overclaim. All six are accounted for below, with the two production defects fixed in this same PR
(see §4a/§4b), the three test-fidelity gaps corrected (§5/§8/§6, each marked "remediation round"),
and the scenario matrix (§9/§10) reconciled to distinguish AU-D6a's own narrow verification result
from complete approved-scenario parity. **This PR no longer claims "no production defect was
found"** — see the Classification section's corrected account.

**Second remediation round (2026-12-10, same day, a further independent review):** the first
round's fingerprint fix (§4a) removed the volatile `generatedAt` field but did not address a
*deeper* source of fingerprint instability: `persistMatchContextPack()`/`recomputePlayerTrends()`
unconditionally deleted and recreated every `DerivedMeasurement`/`DerivedTrend` row on every call,
generating brand-new row ids even when the underlying football evidence — and therefore the
correct computed output — had not changed at all. Since `buildAssistantCoachContext()` embeds each
row's own id in the fingerprinted context, a genuinely idempotent recomputation (e.g. the "Rebuild
Evidence" replay path) could still invalidate an unchanged Assistant Coach review, and could leave
an already-persisted hypothesis citation dangling, purely from row-identity churn. Fixed in this
same PR — see §4c. A related, independently confirmed defect in the same area (stale trends for a
player who loses all evidence for a match) is also fixed as part of §4c.

### 1. AU-D6a scope boundary, applied

Per Gate F's own correction history (`PRODUCTION_ADOPTION_MATRIX.md`'s `AU-D6b` row,
`PRODUCTION_CONTRACTS.md` §D6a/§D6b), the following remain **AU-D6b's** responsibility, not
implemented or expanded here:

- Navigable inspection of cited evidence sources (issue #845).
- Distinct OFF/EMPTY/ERROR/STALE presentation states (issue #846).
- Honest insufficiency messaging (`NoDefensibleHypothesis`) when no defensible hypothesis exists.
- A new source-inspector component, a parallel status-model type, or any production UI change.

This PR implements none of the above. It also does not reopen `AU-D6c` (retracted, F881-01 — see
that entry) and does not fix issue #890 (AU-A8's disclosed concurrent-promote race), which remains
open and separately tracked.

### 2. Real production data path, traced end to end

```
Canonical facts (QualitativeEvidenceObservation, DevelopmentThread, ActualPositionInterval via
DerivedMeasurement's own sourceRefs)
      -> src/lib/development-context/metric-derivation.ts, trend-derivation.ts, recompute-player-
         trends.ts (DerivedMeasurement / DerivedTrend persistence, ADR-0155 B2/B3/B6)
      -> buildAssistantCoachContext() (src/lib/ai/context/assistant-coach.ts)
      -> AiCapabilityContext { normalizedContext, instructions, refMap, evidenceRefs }
      -> src/lib/ai/jobs/runner.ts's processAssistantCoachJob() branch
      -> assistantCoachHypothesesResponseSchema validation + evidenceRefs membership check
      -> persistSuccessfulAssistantCoachRun() (AssistantCoachRun + AssistantCoachHypothesis,
         transactional supersession)
      -> getPlayerAssistantCoachHypotheses() (src/lib/ai/presentation/player-assistant-coach-
         hypotheses.ts)
      -> players/[playerId]/page.tsx's DevelopmentTab (lines 364-381, 442-471 on current main)
      -> AssistantCoachHypothesisPanel (unmodified, AU-A8's own component)
```

Every link above was read directly from source, not inferred. `buildAssistantCoachContext()`
queries `DerivedMeasurement` (filtered `eligible: true`), `DerivedTrend` (unfiltered by
eligibility — see §4 below), `QualitativeEvidenceObservation` (filtered to `extractionRun: {
status: "SUCCEEDED", supersededAt: null }`, deduped by exact statement text via
`dedupeQualitativeObservationsByStatement()`, capped at 80 most recent before a 40-item cap after
dedup), and `DevelopmentThread` (filtered `status: "ACTIVE"`, capped at 10) — all four queried
under a compound `organisationId + playerId` `where` clause, never a post-filter.

### 3. Development-tab composition — existing focus independent of AI hypotheses, confirmed

`DevelopmentTab` (`players/[playerId]/page.tsx:364-381`) runs three independent reads in one
`Promise.all`: `db.developmentThread.findMany()` (the real, coach-authored focus/history),
`getPlayerDevelopmentCycleInsight()` (a separate deterministic "learning cycle" summary), and
`getPlayerAssistantCoachHypotheses()` (the AI hypothesis panel's data). The render tree
(`page.tsx:442-471`) renders the development-focus `TouchlineWidget` from `vm.activeFocus` — built
by `buildDevelopmentInput()` from the `threads` query alone — *before*
`AssistantCoachHypothesisPanel`, with no code path connecting the two: `assistantCoachHypotheses`
is never read by `buildDevelopmentInput()`, and `vm.activeFocus` is never passed to the panel. A
hypothesis cannot overwrite, suppress, or merge into the existing focus — they are two unrelated
variables in the same `Promise.all`, not a hierarchy. This satisfies D03-GROUNDED's "existing
coach-confirmed development focus, kept visually distinct from a grounded AI hypothesis" structurally
(confirmed by reading the composition directly), not merely at the panel-component level AU-A8
already verified.

### 4. Numerical authority and evidence-quality verification

**Measurements are eligibility-filtered at the query boundary** (`eligible: true` in
`buildAssistantCoachContext()`'s own `where` clause) — an ineligible measurement cannot reach the
model at all, never merely flagged.

**Trends are not eligibility-filtered the same way — investigated, found inert, not hardened
defensively.** Unlike measurements, the trend query carries no `eligible: true` filter; every
`DerivedTrend` row for the player is included regardless of its own `eligible` column, with that
column passed through in `quality.eligible` for the model to see. This looked, before
investigation, like exactly the "ineligible trend presented as a reliable finding" risk this
brief's §6.3 asks to check for. **Investigated directly, not assumed:** `recompute-player-
trends.ts` (`src/lib/development-context/recompute-player-trends.ts`) is the *only* write path
that ever creates a `DerivedTrend` row, and it unconditionally writes `eligible: true` on every row
it creates — confirmed by reading the full file, not inferred from the column's existence.
`computeTrendDraft()` (`trend-derivation.ts`) itself only ever returns a draft when at least 6
already-eligible measurements exist for the window; a trend row is structurally never created from
fewer. **Conclusion: a `DerivedTrend` row with `eligible: false` cannot exist in production
today.** The context builder's missing defensive filter is therefore inert, not a reachable
defect — hardening it with a redundant filter against a condition no writer ever produces would be
speculative code with no real-data test possible, not a fix to a demonstrated problem. This is
recorded here as the honest result of the investigation, not silently fixed and not silently
ignored.

**Rate context (exposure denominator) is preserved**, not computed by the AI: `derivedMeasurement`
rows carry `numerator`/`denominator`/`denominatorUnit` fields verbatim into the context (unchanged
from the persisted row); the AI is never asked to compute a rate, only told the unit explicitly.

**The actual-position-interval citation boundary — confirmed, with its own identifier semantics
independently investigated (central to D06-COHERENT).** `metric-derivation.ts`'s `role_seconds`
measurement sets `sourceRefs: [actualPositionTimelineRef(scopeKey)]`, i.e.
`{kind: "ACTUAL_POSITION_INTERVAL", id: scopeKey, label: "Actual-position timeline"}` — a real,
already-production reference. `buildAssistantCoachContext()`'s `evidenceRefs` Set (the
allowed-citation set the runner's semantic check enforces) is built only from `DERIVED_MEASUREMENT`,
`DERIVED_TREND`, `QUALITATIVE_OBSERVATION`, and `HUMAN_ASSESSMENT` keys — **never** an
`ACTUAL_POSITION_INTERVAL` key (confirmed directly by reading the full function). A hypothesis that
cited `{kind: "ACTUAL_POSITION_INTERVAL", id: ...}` directly would be rejected by `runner.ts`'s
`allRefsKnown` check. Production therefore exposes actual-position evidence to the model only as
embedded provenance metadata *inside* a `DERIVED_MEASUREMENT`'s own `sourceRefs` field — a citable
hypothesis can only point at the measurement itself, never directly at the underlying interval.

**Investigated, not assumed: `id: scopeKey` is the correct, intentional identifier for this
reference kind, not a broken attempt at an individual row id.** The remediation review correctly
asked whether `scopeKey` here should instead be a specific `ActualPositionInterval.id` (as it
should be, and was fixed to be, for `DerivedTrend`'s own `DERIVED_MEASUREMENT` references — see
§4b). Reading `buildRoleSecondsDrafts()` directly settles the question: its own
`contributingIntervals` map collects a **list** of interval encodings per player+position, because
a single `role_seconds` measurement can genuinely be computed from *multiple* `ActualPositionInterval`
rows (e.g. two separate stints at the same position within one match) — confirmed with a new test,
`metric-derivation.test.ts`'s "produces an ACTUAL_POSITION_INTERVAL sourceRef keyed by the match
scopeKey...", which constructs exactly this two-stint case and shows both stints are summed into
one measurement while `sourceRefs` stays the match-scoped reference and `inputRevision` (fed from
`contributingIntervals`) is what actually changes per the fine-grained interval set. A single
interval row id could not honestly represent that one-to-many relationship. `scopeKey` here
identifies a match-scoped aggregate timeline — a different, legitimate semantic for this one
reference kind, not the same "one row, one id" contract `DERIVED_MEASUREMENT`/`DERIVED_TREND`
references carry. New regression tests: `metric-derivation.test.ts`'s test above (the real
derivation path) and `assistant-coach.test.ts`'s context-projection test, **renamed** to
"CONTEXT PROJECTION ONLY: ..." specifically so it is not read as proving row-level provenance it
never established (see §5's "remediation round" note).

**Instructions reinforce, but do not structurally enforce, numerical authority.** The context
builder's own instructions string explicitly tells the model "Never recalculate role seconds, zone
shares, co-presence, game-state splits, or trend direction yourself — cite the supplied value" and
"supportingRefs and contradictingRefs copied verbatim from the evidenceRef field... never construct
or guess a ref." This is a prompt-level instruction, not a structural guarantee the runner can
verify — the runner can and does verify that a cited ref *exists* in `context.evidenceRefs` (schema
+ reference validity, see §7 below), but it cannot verify that the model actually refrained from
mentally recalculating a number before writing its `statement` prose. No test can prove a negative
about model behavior; this is disclosed as a limitation of the validation layer, not silently
assumed solved.

### 4a. Real defect found and fixed: unstable Assistant Coach source fingerprint

**Root cause.** `buildAssistantCoachContext()`'s `normalizedContext` previously included
`generatedAt: new Date().toISOString()`. This exact object is both (1) the real `input` sent to the
AI provider and (2) the exact value `computeSourceFingerprint()` hashes
(`runner.ts`'s `currentFingerprint`, used for the "already succeeded, reuse it" short-circuit and
for `persistSuccessfulAssistantCoachRun()`'s own stored `sourceFingerprint`). `fingerprints.ts`'s
own doc comment states the contract plainly: "a review is reused — never re-run — as long as its
source fingerprint is unchanged." A wall-clock field defeats that contract by construction: two
builds of byte-identical underlying evidence, built even a millisecond apart, produced two
different fingerprints, so the runner's `db.assistantCoachRun.findFirst({ sourceFingerprint:
currentFingerprint, status: "SUCCEEDED" })` short-circuit check could never match on anything but
luck. In practice this meant Assistant Coach would **re-call the provider and create a new,
superseding run on every single trigger**, for every player, regardless of whether anything about
their evidence had actually changed — a real, significant, silent correctness-and-cost defect this
unit's own original verification pass did not catch (because its tests used a hand-built, static
fake `AiCapabilityContext` for the runner tests, never the real context builder end to end).

**Confirmed isolated to this one capability.** `grep`-checked: no other capability's `context/*.ts`
builder (`match-prep.ts`, `post-match-review.ts`, `round-review.ts`, `lineup-review.ts`,
`weekly-team-review.ts`, `development-cycle-review.ts`, `pre-match-expectations.ts`) includes a
`generatedAt`/wall-clock field in its own `normalizedContext`. `grep`-confirmed: nothing downstream
ever read `normalizedContext.generatedAt` — it existed purely as dead weight with a real cost, not
a field anything relied on.

**Fix.** Removed the field entirely (the smallest correction consistent with the existing
architecture, per the remediation brief's own preferred option) — not moved elsewhere, not
hard-coded, not a change to the shared `computeSourceFingerprint()`/`stableSerialize()` utility
itself (which remains correctly generic: "the caller must already have normalized the context
before it reaches this module," per that file's own doc comment — this was a caller-side bug, not
a fingerprint-utility bug).

**Deterministic ordering, checked and corrected alongside it.** The remediation review also asked
whether array ordering elsewhere in the same object could flip between two builds of identical
evidence without any content actually changing (which would also change the hash even though
nothing material changed). Investigated directly: `persistMatchContextPack()` creates every
measurement for one match inside a single `$transaction()`, and Postgres's `now()` is constant
within one transaction — so sibling measurements for the same match (different metrics/dimensions)
commonly share an **identical** `computedAt`, and the measurement query's prior `orderBy: {
computedAt: "desc" }` had no tiebreaker, meaning Postgres gave no ordering guarantee among those
ties. The trend query had **no explicit ordering at all**. The qualitative-observation and
active-thread queries had the same single-field-timestamp-only pattern. Fixed by adding a stable
secondary `{ id: "asc" }` tiebreaker to all four queries (trends: `{ id: "asc" }` as the only order,
since none existed before) — additive, no semantic reordering of anything that previously had a
real, meaningful order, since none of these arrays carry order-dependent meaning to the model (the
instructions never ask it to weight earlier items over later ones).

**Backward compatibility, investigated per the brief's own §3.5.** No schema change was made or is
needed — `sourceFingerprint` remains a plain string column. There is no real persisted production
data for this not-yet-widely-used capability to migrate, but the general behavior is stated
plainly regardless: the very first `buildAssistantCoachContext()` call for a given player after
this fix ships will almost certainly compute a fingerprint that differs from whatever
`generatedAt`-tainted value an older `SUCCEEDED` run (if one exists) stored, causing exactly **one**
bounded replacement review (the existing, unmodified supersession mechanism — never a repeated
regeneration loop, since every subsequent call with unchanged evidence now reuses correctly). This
is the same "one bounded transition, not a migration" outcome the brief itself names as acceptable.
No backfill script was written or is needed.

**Regression tests**, all real-database, all independently verified to fail against the original
code (reverted the fix, re-ran, watched each fail with the predicted symptom, then restored it) —
see `src/lib/ai/context/__tests__/assistant-coach.test.ts`'s new "AU-D6a source-fingerprint
stability" block and `src/lib/ai/jobs/__tests__/assistant-coach-runner.test.ts`'s new "AU-D6a:
real-context fingerprint reuse through the runner" block:

- Two builds of the same unchanged evidence, with real wall-clock time elapsing between them,
  produce an identical fingerprint.
- A genuine evidence change (a new eligible measurement) produces a different fingerprint.
- Two measurements sharing an identical, explicitly-tied `computedAt` still produce a stable
  fingerprint across repeated builds.
- End to end, through the real runner, registering the real (not fake) capability handler against
  a real seeded player: a second job for unchanged evidence makes **no** redundant provider call
  and creates **no** second run row; a third job after a genuine evidence change *does* make a new
  provider call and creates a second, properly superseding run.

### 4b. Real defect found and fixed: `DerivedTrend.sourceRefs` cited the wrong identifier

**Root cause.** `recompute-player-trends.ts` built each `DerivedTrend`'s `sourceRefs` as:

```typescript
const sourceRefs: EvidenceRef[] = [...scopeKeys].map((scopeKey) => ({
  kind: "DERIVED_MEASUREMENT",
  id: scopeKey,
}));
```

`scopeKey` is a match/event-match id, **not** a `DerivedMeasurement.id`. Unlike
`ACTUAL_POSITION_INTERVAL`'s `actualPositionTimelineRef()` (§4 above, investigated and confirmed
intentional), `DERIVED_MEASUREMENT` is unambiguously a "one row, one id" reference kind elsewhere in
this same codebase (`metric-derivation.ts`'s own measurement-producing functions, and the context
builder's own `evidenceRefKey("DERIVED_MEASUREMENT", m.id)`, always use the real persisted row id).
A trend's own `sourceRefs` claiming `kind: "DERIVED_MEASUREMENT"` with a match-scope-key `id`
therefore never resolved to any real `DerivedMeasurement` row — a genuinely broken, dishonest
provenance reference, violating ADR-0155 §6's own stated contract ("referencing, never copying, the
source — the full record stays queryable from its own owning table"). This reference is never
itself a directly-citable top-level evidence ref in the Assistant Coach context (the context
builder only ever registers a trend's own `DERIVED_TREND\u0000<trend.id>` key, never anything from
inside its `sourceRefs`), so the defect was functionally inert for citation-acceptance purposes —
but it is a real, user-visible-to-any-future-provenance-tooling data-integrity defect in what gets
persisted, not merely a cosmetic one, and the brief's own instruction was correctly not to leave it
undocumented regardless of blast radius.

**Fix.** `recomputePlayerTrends()` now carries each measurement's own real `id` through its grouping
(a group is a specific metric+dimension combination; `persistMatchContextPack()` replaces every
measurement for a match wholesale on each recompute, so within one group there is at most one
measurement per `scopeKey` — a per-group `scopeKey -> measurementId` map is therefore exact, not an
arbitrary "a measurement sharing the same match id" guess the brief explicitly warned against), and
builds each trend's `sourceRefs` from the real measurement ids that actually fed its previous/latest
windows — never the scope keys. `previousWindowMatchIds`/`latestWindowMatchIds` (the schema's own,
separately-documented "string[] of match/event-match ids" columns) are correctly left unchanged,
since those fields are supposed to hold match ids, not measurement ids — only `sourceRefs`'s
`DERIVED_MEASUREMENT` entries were wrong. No trend-math change: materiality thresholds, direction,
previous/latest aggregation, the six-eligible-match rule, player/organisation scoping, and League/
Event parity are all byte-for-byte unchanged (confirmed by the pre-existing 2 tests passing
unmodified, with no numeric assertion altered).

**Historical materialization.** No migration or backfill script was written. `recomputePlayerTrends()`
already wholesale-deletes and recreates every `DerivedTrend` row for a player on each call (the same
"replace current derived materialization" pattern `persistMatchContextPack` uses for
`DerivedMeasurement`), and this function is already called from the existing post-match-learning
recompute chokepoint (ADR-0155's own established, no-new-trigger-system convention) — so any
previously-malformed trend row self-heals the next time that player's trends are recomputed, with
no new operational mechanism needed. A player whose trends are never recomputed again would keep a
stale, malformed reference indefinitely, but inventing a backfill script for that case was judged
disproportionate (no real production data exists yet for this not-yet-widely-used feature, and the
brief itself cautions against "a broad automatic production backfill without established
operational safeguards").

**Regression tests**, all real-database, all independently verified to fail against the original
code — see `src/lib/development-context/__tests__/recompute-player-trends.test.ts`'s new "DERIVED_
MEASUREMENT sourceRefs identify real measurement rows (AU-D6a remediation)" block:

- Every `sourceRef` resolves to a real `DerivedMeasurement` row, scoped to the correct player,
  organisation, metric, and dimensions, with the previous/latest window correspondence intact.
- The match/event-match scopeKey itself is never used as the `id` (the exact original defect).
- Two different metric+dimension groups sharing the identical six matches never cite each other's
  measurement ids (the "simple scopeKey map might be insufficient" risk the brief named explicitly).
- League and Event matches resolve identically (parity).
- A rerun with unchanged measurements produces no dangling or duplicate references.

### 4c. Real defect found and fixed (second remediation round): unstable evidence-record identity across idempotent recomputation

**Root cause.** `persistMatchContextPack()` (`src/lib/development-context/persist-match-context.ts`)
and `recomputePlayerTrends()` (`recompute-player-trends.ts`) both unconditionally deleted every
existing row for their scope and recreated the full set from scratch on every call —
`tx.derivedMeasurement.deleteMany({...}); tx.derivedMeasurement.createMany({...})`, and the
identical pattern for `DerivedTrend`. A brand-new cuid was generated for every row on every call,
**even when the freshly computed materialization was byte-for-byte identical to what was already
persisted.** Because `buildAssistantCoachContext()` embeds each measurement's and trend's own `id`
directly in the context it fingerprints, a genuinely idempotent recomputation — most importantly
the real "Rebuild Evidence" replay path (`replayPostMatchLearningHistory()`, which calls
`runPostMatchLearning(ref, ..., "REPLAY")`, which calls `persistMatchContextPack()`) — could still
silently invalidate an unchanged Assistant Coach review purely from row-identity churn, after the
first remediation round's `generatedAt` fix had already addressed the *other* source of
fingerprint instability. It would also leave any already-persisted
`AssistantCoachHypothesis.supportingRefs`/`contradictingRefs` that cited the old, now-deleted row
id dangling, even though nothing about the cited evidence had actually changed.

**A related, independently confirmed defect in the same function:** `persistMatchContextPack()`
derived which players need their trends recomputed (`affectedPlayerIds`) **only from the newly
computed drafts' own players** — never from players who had an *existing* measurement for this
match before the call. A player who loses every measurement for a match (e.g. a correction
establishes they never actually took the field) would have their stale measurement deleted by the
unconditional `deleteMany`, but — because they appear in neither the old nor the new
`affectedPlayerIds` set under the original logic — `recomputePlayerTrends()` would never run for
them, leaving any of their existing trends uncorrected and potentially citing a now-deleted
measurement.

**Fix — the smallest correction satisfying the brief's own invariants, no new identifier
convention, no upsert-everywhere rewrite, no semantic/value-based fingerprint scheme:**

- `persistMatchContextPack()` now reconciles against each measurement's own natural identity
  (`playerId` + `metricKey` + `scopeKey` + `dimensions` — never the computed *value*, which is
  content, not identity). An identity-matched existing row whose full content (every
  non-identity, non-storage-metadata field, including `sourceRefs`) is byte-identical to the new
  draft is left completely untouched — no write, no new `computedAt`. An identity-matched row
  whose content differs is updated in place (same `id`, new content, `computedAt` bumped). A new
  identity with no existing row is inserted fresh. An existing row whose identity no longer
  appears in the new drafts is deleted. The content-equality check uses a small, local,
  independent canonical-JSON comparison (`materialization-equality.ts`'s `canonicalJsonEqual`) —
  deliberately not imported from `src/lib/ai/fingerprints.ts`'s own equivalent helper, since that
  would invert the real dependency direction (the AI layer already depends on
  `development-context`, not the other way around).
- `affectedPlayerIds` is now the **union** of players who had an existing measurement for this
  match and players with a new draft — not only the latter — so a player who loses all evidence
  for a match still gets their trends correctly recomputed (and, if now ineligible, removed) in
  the same call that removes their stale measurement.
- `recomputePlayerTrends()` applies the identical reconciliation pattern for `DerivedTrend`, keyed
  by `metricKey` + `dimensions` (playerId is fixed per call). Critically, the content-equality
  check **includes `sourceRefs`**, not just the numeric fields — the brief's own instruction ("a
  trend with correct numbers but invalid source references is not equivalent to a correct trend").
  This means a legacy row still carrying the first remediation round's own fixed defect (a
  match-scope-key `id` instead of a real measurement id) is correctly detected as "changed"
  (its `sourceRefs` differ from a freshly computed, correct draft) and is **repaired via the same
  update-in-place path**, preserving its own `id` — recomputation self-heals a pre-fix row, it is
  never left malformed merely because its numbers still matched.

**Numerical authority unchanged.** No measurement formula, exposure normalization, eligibility
rule, trend-direction/materiality computation, six-eligible-match rule, previous/latest window
definition, or League/Event handling was touched — every pre-existing test in both files (2 in
`recompute-player-trends.test.ts`, 2 in `persist-match-context.test.ts`) passes unmodified, with no
numeric assertion altered.

**Concurrency, investigated per the brief's own §8, not newly solved.** The read-diff-write
sequence is now performed entirely inside the existing `db.$transaction()` boundary for both
functions (previously, the delete was inside the transaction but there was no read at all to
race). No new locking or serialization infrastructure was added — the brief's own instruction was
explicit not to add one "unless required by a demonstrated race," and concurrent recomputation of
the identical match/player was already an unaddressed, pre-existing property of the unconditional
delete+recreate approach, not a new gap this fix introduces.

**Backward compatibility.** No schema change. Every currently-persisted `DerivedMeasurement`/
`DerivedTrend` row keeps its existing `id` indefinitely unless and until its own content genuinely
changes or it is recomputed away — the new code path only ever *preserves* an id more often than
the old one did; it never invalidates one that would have survived under the old code.

**Regression tests**, all real-database, all exercising the real production pipeline (real
lineup → real `rebuildActualTimeline`/`rebuildEventActualTimeline` → real
`persistMatchContextPack`/`recomputePlayerTrends`, never a hand-crafted draft), all independently
verified to **fail** against the pre-fix code with the exact predicted symptom before being
restored and confirmed passing:

- `src/lib/development-context/__tests__/persist-match-context.test.ts`'s new describe block:
  a real League match's measurements keep their own ids (and `computedAt`) across a real
  idempotent replay, and the real Assistant Coach fingerprint built from that player's context is
  identical before and after the replay (League); the identical guarantee for a real Event match
  (parity); a player who loses every measurement for a match has their stale row deleted *and* a
  deliberately-unreachable pre-seeded stale trend row for them is cleaned up only because the
  affected-player union now actually includes them.
- `src/lib/development-context/__tests__/recompute-player-trends.test.ts`: the existing rerun test
  extended to assert the trend row's own `id`/`computedAt` are preserved, not merely that the count
  stays at one; a new test seeding a legacy malformed `sourceRefs` row and confirming recomputation
  repairs it in place under the same `id`.
- `src/lib/ai/jobs/__tests__/assistant-coach-runner.test.ts`'s new "Test H" block: the real AI job
  runner, registered with the real (not fake) capability handler, against a real League match
  driven through the real lineup/timeline/persistence pipeline — a real idempotent replay produces
  no redundant provider call and no second run, while a second, genuinely new match's worth of
  evidence for the same player correctly produces a new provider call and a properly superseding
  run.

### 5. Tenant and player isolation — verified with real database tests, not assumed

New tests in `src/lib/ai/context/__tests__/assistant-coach.test.ts` (none existed for this before
this PR):

- An invalid/wrong-organisation player scope returns `null` before any provider request could be
  built (the `db.player.findFirst` lookup itself fails the organisation match).
- A measurement whose own `organisationId` disagrees with the requested scope (a data-integrity
  edge case, not a normal write path) is excluded even though its `playerId` matches.
- Another player's measurement, within the same organisation, never appears in this player's
  context.
- An active development thread belonging to a different player is excluded (`HUMAN_ASSESSMENT`
  key absent from `evidenceRefs`).

All four pass against the real, unmodified `buildAssistantCoachContext()` — no production code
change was needed; the existing `organisationId + playerId` compound `where` clauses on every one
of the four underlying queries already provide this isolation. These tests exist because the
pre-existing coverage (4 tests, none DB-isolation-focused) never actually exercised it.

**Remediation round — a genuine test-fidelity gap found and fixed.** The original "includes a
derived trend even when the player has zero measurements..." test reused the shared `fixtureIds`
fixture's `players[0]`, a player other tests earlier in the same file had already given real
measurements to (this file's shared database is never truncated between individual tests, only in
`afterAll`). The test's own name asserted "zero measurements" without that ever being true by the
time it ran — it happened to still pass only because its assertions never checked measurement
*absence*, only trend *presence*. Fixed by using a dedicated, fresh, isolated player fixture and
adding an explicit `expect(await testDb.derivedMeasurement.count(...)).toBe(0)` precondition plus a
direct `expect(normalized.measurements).toEqual([])` assertion on the built context itself, so the
test's name and its actual guarantee now agree.

### 6. Superseded and failed evidence — verified excluded

Two new tests prove a `QualitativeEvidenceObservation` attached to a `SUPERSEDED` or `FAILED`
extraction run never reaches the context (the builder's inline `extractionRun: { status:
"SUCCEEDED", supersededAt: null }` filter, hand-written rather than importing
`qualitative-evidence-service.ts`'s own private `ACTIVE_RUN_FILTER` constant — a minor, non-
behavioral duplication noted here, not fixed, since `ACTIVE_RUN_FILTER` is not currently exported
and exporting it solely to deduplicate one literal is a judgment call outside this unit's bound).
A trend row is included even with genuinely zero measurements present for that player (trends are
not gated on measurements existing), confirmed by the corrected test described in §5.

### 7. Schema validity vs. reference validity vs. substantive support — the central distinction this unit was asked to draw

Three genuinely different guarantees exist in this pipeline, and production only provides the
first two:

1. **Schema-valid** — `assistantCoachHypothesesResponseSchema.safeParse()` (zod) guarantees the
   response has the right shape: a `statement` string, an `uncertainty` enum value,
   `supportingRefs`/`contradictingRefs` arrays of `{kind, id}` objects with `kind` drawn from the
   7 allowed values, and a `missingEvidence` string array. **Verified by existing + this PR's
   tests** (e.g. "fails the job when the response fails schema validation").
2. **Reference-valid** — `runner.ts`'s `allRefsKnown` check (reusing `evidenceRefKey()` from the
   context builder) guarantees every cited `{kind, id}` pair was one of the exact refs this
   context actually produced. It does **not** check that the citation makes sense for the claim
   being made — a legitimately-existing measurement can be cited to support an unrelated
   statement, and nothing in this layer catches that. **Verified by existing + this PR's tests**
   (e.g. "fails the job... when the response cites an evidence ref the context never produced";
   the new contradicting-only-citation-shape test, §8).
3. **Substantively evidence-supported** — whether the hypothesis's actual claim follows from the
   cited evidence's real content (a count is not presented as a rate; a player-specific
   observation is not generalized to the squad; a trend does not imply a causal mechanism the
   measurement doesn't establish). **Production does not validate this computationally at all.**
   Nothing in `runner.ts`, `assistant-coach.ts`, or the schema can detect a model that cites a real,
   correctly-referenced measurement in support of a claim that measurement doesn't actually
   establish. The context builder's own prompt instructions (§4 above) are the *only* mechanism
   steering the model toward honest claims, and a prompt instruction is not a verifiable guarantee.

**This PR does not claim level 3 is satisfied anywhere it isn't**, and does not introduce a new AI
validation service to close this gap — per this unit's own explicit non-goal and the brief's
instruction not to add one without a demonstrated, directly scoped defect and authorization. No
such defect was demonstrated against real production data; the gap is structural and disclosed,
not a bug to patch.

### 8. Contradiction handling — carrying and displaying, not automatically detecting

Verified directly: nothing in `buildAssistantCoachContext()`, the hypothesis schema, or
`runner.ts`'s validation computes or checks whether two pieces of evidence actually disagree. The
model is free to populate `contradictingRefs` with any reference-valid citation; the runner
preserves whatever the model supplies without judging its semantic correctness (consistent with
§7's point 2/3 distinction). What production *does* guarantee structurally:

- `contradictingRefs` and `supportingRefs` are independent arrays, both persisted verbatim
  (`AssistantCoachHypothesis.supportingRefs`/`.contradictingRefs`, both `Json` columns) — neither
  can silently overwrite or absorb the other.
- `dedupeQualitativeObservationsByStatement()` only collapses **byte-identical** (case/whitespace-
  normalized) statements, keeping the newest — two genuinely different statements, even ones that
  disagree about the same subject, are never merged into one. Confirmed by reading the function
  directly: it keys only on exact normalized text.
- An active `DevelopmentThread` (a coach's own stated focus) and a `QualitativeEvidenceObservation`
  (a coach's own post-match-debrief-derived statement) are two structurally distinct evidence
  kinds (`HUMAN_ASSESSMENT` vs. `QUALITATIVE_OBSERVATION`) that never collapse into one record —
  an earlier coach judgment is never silently resolved by a later, unrelated one at the persistence
  layer.

**Remediation round — the original D06-CONTRADICTION test's own fidelity gap, found and fixed.**
The first version of this unit's own new test here (now renamed "validates and persists a
contradicting-only citation shape...") cited one single, generic, fixture-fake `DERIVED_MEASUREMENT`
ref while its statement text claimed "the two most recent coach observations disagree" — the test
proved only that the runner's reference validation accepts a contradicting-only citation shape, not
that any genuine, real, two-source contradiction was ever exercised. A separate, new,
source-grounded test was added:
`src/lib/ai/jobs/__tests__/assistant-coach-runner.test.ts`'s "D06-CONTRADICTION: genuinely
disagreeing real sources" seeds two real, independently verifiable records for the same player, an
earlier `DevelopmentThread` ("Reads defensive transitions consistently") and a later
`QualitativeEvidenceObservation` ("Repeated difficulty recognizing defensive-transition situations
...") concerning the identical substantive claim — confirms both are present and individually
referenceable in the real context *before* involving the runner at all, then runs a fake-provider
response citing one as `supportingRefs` and the other as `contradictingRefs` through the real
runner, and confirms both are persisted correctly, independently, with their real identity/kind/
chronology intact and neither overwriting the other.

**Conclusion, stated precisely per this brief's own instruction, now backed by a genuinely
source-grounded test, not only a schema-shape one:** production can *carry and display* a
model-asserted contradiction (both refs preserved, independently inspectable at the panel level per
AU-A8's own §6 finding on evidence-ref labelling) but has **no automatic contradiction-detection
capability** — that capability does not exist anywhere in this pipeline, and this PR does not build
one. The real sources' own disagreement in the new test is a fact this test's own fixture
establishes and hands to the (fake) provider as a given, exactly as a real provider's own
interpretation would be received: an untrusted claim the runner only checks for reference validity.

### 9. D03 scenario conformance matrix

| Scenario | Required verification | Verdict | Evidence |
|---|---|---|---|
| `D03-GROUNDED` | Existing coach-confirmed focus stays independent of a grounded AI hypothesis citing a trend + observations + one contradicting observation | **PASS** | §3 above (structural independence, confirmed by direct composition reading); supporting/contradicting refs both persist verbatim (§8); uncertainty and missing evidence render honestly (AU-A8's existing panel tests, unmodified). The approved design also mounts a directional `EvidenceSourceInspector` alongside this scenario's core requirement — that capability does not exist in production (issue #845, AU-D6b) and is correctly not claimed here; this verdict covers only the focus/hypothesis-independence requirement this scenario's own register row actually names as "required state." |
| `D03-SPARSE` | Zero hypotheses is a valid, non-fabricated outcome; no development focus auto-created | **PARTIAL** | Generation/persistence half: **verified real** — a schema-valid zero-hypothesis response is accepted and persisted (`AssistantCoachRun` SUCCEEDED, zero `AssistantCoachHypothesis` rows; §4a/§11). `AssistantCoachHypothesisPanel` already returns `null` for an empty array (AU-A8, unchanged). Overall verdict is `PARTIAL`, not `PASS`, because the approved `NoDefensibleHypothesis` honest-insufficiency presentation this scenario's own register row requires does not exist in production — correctly out of this unit's bound (AU-D6b, issue #846). |
| `D03-DECISION-FLOW` | Multiple hypotheses preserve independent identity/order; acting on one never resolves another; a failed Promote leaves the card usable | **PASS** | New test: 3 hypotheses persist with `displayOrder` 0/1/2, distinct statements/uncertainties, and independently-mutable `state` (changing hypothesis 2's state to `DISMISSED` leaves 1 and 3 `ACTIVE`). Sequential duplicate-action rejection and failed-Promote card-usability are AU-A8's own, unmodified, already-passing coverage (not re-duplicated here, per this brief's own instruction) — reused, not re-verified from scratch. **Concurrent action integrity is explicitly excluded from this PASS** — issue #890 remains open, disclosed by AU-A8, not touched here; this verdict covers only the verified sequential behavior. |

### 10. D06 scenario conformance matrix

| Scenario | Required verification | Verdict | Evidence |
|---|---|---|---|
| `D06-COHERENT` | A real context can combine derived measurements/trends, a qualitative observation, and actual-position-interval-backed evidence in one hypothesis, without conflating their classes | **PASS**, with real source integrity independently verified (not assumed) before assigning it | §4's `ACTUAL_POSITION_INTERVAL`-via-`sourceRefs` finding, now backed by two layers of real verification: a real-DB context-builder test (measurement/trend/observation/thread inclusion, isolation, the citation boundary) and a real-derivation-path test (`metric-derivation.test.ts`, confirming `actualPositionTimelineRef()`'s match-scoped-aggregate identifier is intentional, not broken — §4). Production can supply multiple real evidence classes to the model, and a `DERIVED_MEASUREMENT`'s own embedded `sourceRefs` can legitimately carry interval provenance — but a hypothesis can only *cite* the measurement/trend/observation/thread itself, never the interval directly. No UI Lab fixture-only claim is relied on anywhere in this verdict. |
| `D06-CONTRADICTION` | Production can preserve two sources disagreeing about the same substantive claim, without fabricating resolution | **PASS** (carry/preserve), now proven with genuinely disagreeing real source records, not only a citation-shape fixture — **no automatic detection** (§8, explicitly disclosed, not a reason to downgrade this verdict per the remediation brief's own framing) | §8's new "D06-CONTRADICTION: genuinely disagreeing real sources" test — two real, independently-verified-present records (an earlier `DevelopmentThread`, a later `QualitativeEvidenceObservation`) concerning the identical substantive claim, both correctly persisted and never overwriting each other. The earlier, schema-shape-only test is retained, renamed, and re-scoped to what it actually proves (§8). |
| `D06-SPARSE` | Zero hypotheses is a valid outcome; the production loader's internal distinctions (missing data vs. insufficient exposure vs. no contradiction vs. explicit uncertainty) are identified, and which reach the UI are stated honestly | **PARTIAL** | Generation half verified real (same zero-hypothesis persistence mechanism as D03-SPARSE, §4a/§11). Internally, production *can* distinguish an ineligible measurement (excluded from context entirely), a trend that hasn't reached 6 eligible matches (never persisted as a trend row at all — `computeTrendDraft()` returns `null`), and explicit model-reported `uncertainty`/`missingEvidence` — but none of these three internal distinctions reach the coach-facing UI as named states; they all collapse into either "no hypothesis shown" or a rendered hypothesis's own prose. Overall verdict is `PARTIAL` because honest, distinct insufficiency presentation (this scenario's own named requirement) is AU-D6b's bound, not built here. |
| `D06-SOURCE-INSPECTION` | A hypothesis can retain multiple cited evidence identifiers and kinds; Promote gating works; navigable per-source inspection is this scenario's own named requirement | **PARTIAL** | Multiple-evidence-kind citation and persistence are real and verified (the same mechanism §9's `D03-DECISION-FLOW` and §10's `D06-COHERENT` exercise). Promote's existing focus-input gating (disabled until non-empty) is AU-A8's own unmodified, already-tested behavior. **Overall verdict corrected from an earlier `PASS` to `PARTIAL`**: this scenario's own register row names "each independently expandable" source inspection as part of its required state, not merely as directional decoration alongside it (unlike `D03-GROUNDED`/`D06-COHERENT`, where source inspection is additive UI, not the named requirement) — no `EvidenceSourceInspector`-equivalent exists in production (issue #845, AU-D6b), so complete scenario parity is not claimed. AU-D6a's own narrower citation/persistence/gating responsibility is conformant; the scenario as a whole is not. |

**Verdict rule, applied consistently:** `PASS` = the full relevant behavior **this scenario's own
named required state** describes is verified against real production code/database, not a
fixture, with no material named requirement left unmet. `PARTIAL` = some required behavior
conforms but a material, already-identified, named requirement is absent and correctly deferred to
a different adoption unit (never silently claimed complete). No row is marked `PASS` or `PARTIAL`
on the strength of a UI Lab candidate alone. **A scenario's directional, non-required "components
mounted" extras (e.g. a source inspector mounted alongside a scenario whose own register row does
not name source inspection as required) do not by themselves downgrade a `PASS` — only an
unmet *named* requirement does.**

### 11. Persistence and supersession — verified

- Provider output is schema-validated (`assistantCoachHypothesesResponseSchema.safeParse`) before
  anything is written — a `safeParse` failure never reaches persistence (existing test, unchanged).
- Unknown evidence references are rejected before persistence (existing test, unchanged; the
  precise semantics are §7's "reference-valid" guarantee, not a substantive-truth guarantee).
- `persistSuccessfulAssistantCoachRun()` marks every prior `SUCCEEDED` run `SUPERSEDED` and creates
  the new run + its hypotheses inside one `db.$transaction()` — an interrupted run cannot leave a
  superseded-but-not-replaced state (existing test: "supersedes the previous run..." unchanged).
- A schema-valid, zero-hypothesis response is now explicitly proven to persist as a `SUCCEEDED`
  run with zero hypothesis rows (new test, §9/§10 above) — not previously tested for this
  capability's own branch.
- Display order is the creation-order array index, stable and independently verified per-row-
  mutable (new multi-hypothesis test, §9).
- A provider-call failure (`forceNextExecuteFailure`) creates **no** `AssistantCoachRun` row at
  all, regardless of retry/fail outcome (new test) — a failed generation can never masquerade as a
  successful one.
- History is never deleted: superseded runs/hypotheses remain queryable rows with their own
  `status`/`state`, confirmed by the existing supersession test's own assertions (unchanged).
- **New, this remediation round:** a completed run is correctly *reused* (no redundant provider
  call, no duplicate run) for genuinely unchanged real evidence, and correctly *superseded* once
  evidence genuinely changes — proven end to end through the real runner against the real,
  now-fixed context builder (§4a).
- **New, this remediation round:** every `DerivedTrend.sourceRefs` entry persisted by
  `recomputePlayerTrends()` now resolves to a real `DerivedMeasurement` row, correctly scoped to
  player/organisation/metric/dimensions and correctly split across previous/latest windows, with no
  dangling or duplicate references across a rerun (§4b).
- **New, second remediation round:** `DerivedMeasurement`/`DerivedTrend` row identity is now
  preserved across a genuinely idempotent recomputation (real lineup/timeline unchanged → same
  row `id`s, same `computedAt`), proven through the real `persistMatchContextPack`/
  `recomputePlayerTrends` pipeline, not a hand-crafted draft — and, end to end, the real Assistant
  Coach runner correctly reuses a completed run (no redundant provider call) across a real replay
  of that same recomputation, while a genuinely new match's worth of evidence still produces a
  real new, properly superseding run (§4c).
- **New, second remediation round:** a legacy `DerivedTrend` row still carrying the first
  remediation round's own fixed `sourceRefs` defect is repaired in place (same `id`, corrected
  content) the next time it is recomputed — recomputation is self-healing for this exact defect
  class, not merely non-regressive (§4c).
- **New, second remediation round:** a player who loses every measurement for a match (not merely
  one whose new draft set happens to be non-empty) has their trends correctly recomputed as part
  of the same call that removes their stale measurement — the affected-player set is the union of
  previously-existing and newly-computed players, never only the latter (§4c).

### 12. Production presentation and AU-A8 overlap, precisely bounded

`AssistantCoachHypothesisPanel` itself, its evidence-kind labelling, its Promote/Dismiss action
wiring, and its responsive/accessibility properties were all independently verified by AU-A8
(PR #891, merged) and are not re-verified here — re-running that exact matrix against the identical,
unmodified component would be duplicate work this brief explicitly asks to avoid. What this unit
adds on top: the `DevelopmentTab`'s own composition (§3), the context-builder's evidence-class
handling (§4-§8, including the three real production fixes in §4a/§4b/§4c), and the D03/D06-specific
generation/persistence properties (§9-§11) that AU-A8's own A05/A08 scenarios never exercised (AU-A8
used a single generic hypothesis per test; it never needed to prove multi-hypothesis independence,
zero-hypothesis persistence, the interval-citation boundary, fingerprint stability, trend
source-reference identity, evidence-record identity across recomputation, or cross-source
evidence-class mixing — all specific to D03-DECISION-FLOW/D06-COHERENT/D06-SPARSE or to this
unit's own remediation findings).

### 13. Responsive, accessibility, and interaction verification

**Not independently re-captured by this PR.** The three production fixes in §4a/§4b/§4c
(`src/lib/ai/context/assistant-coach.ts`, `src/lib/development-context/recompute-player-trends.ts`,
`src/lib/development-context/persist-match-context.ts`, and the new
`src/lib/development-context/materialization-equality.ts`) are all server-side, non-visual,
data-correctness corrections — none touches any rendered markup, component, or style. Every other
file this PR changes is a `.test.ts` file or this documentation file. AU-A8's own §11 disclosure
(component-level jsdom verification only; no real-browser Playwright coverage of Player Detail's
Development tab exists anywhere in this repository) remains accurate and unchanged by this PR —
there is nothing new to verify at the responsive/accessibility/browser level because nothing in
the rendered UI changed. This is stated plainly rather than claimed `NOT_APPLICABLE` by omission.

### 14. Tests and validation

New/changed, all against real production code/database, none fixture-only:

- `src/lib/ai/context/__tests__/assistant-coach.test.ts` (4 → 16 total): 9 evidence-correctness
  tests (cross-organisation scope rejection; cross-organisation measurement exclusion; cross-player
  measurement exclusion; trend-only-with-genuinely-zero-measurements context inclusion, corrected
  per §5; superseded-observation exclusion; failed-run observation exclusion; cross-player
  active-thread exclusion; the `ACTUAL_POSITION_INTERVAL` context-projection test, renamed per §4;
  the "never recalculate" instructions-content assertion) plus 3 new source-fingerprint-stability
  tests (§4a).
- `src/lib/ai/jobs/__tests__/assistant-coach-runner.test.ts` (5 → 12 total): zero-hypothesis
  successful persistence; multi-hypothesis independent-identity/order persistence; a
  contradicting-only citation *shape* test, renamed per §8 to state precisely what it proves;
  provider-call-failure creates no run row; a real-context fingerprint-reuse/invalidation test
  (§4a); a genuinely source-grounded D06-CONTRADICTION test (§8); "Test H" — the real runner
  against a real recomputation lifecycle, proving reuse survives an actual replay and a genuinely
  new match still invalidates correctly (§4c).
- `src/lib/development-context/__tests__/recompute-player-trends.test.ts` (2 → 7 total): the
  existing rerun test extended to assert row-`id`/`computedAt` stability, not just count (§4c); 4
  tests proving `DerivedTrend.sourceRefs` resolve to real measurement rows, correctly scoped and
  windowed, not confused across sibling metric+dimension groups, consistent across League/Event,
  and free of dangling/duplicate references on rerun (§4b); "Test G" — a legacy malformed
  `sourceRefs` row is repaired in place by recomputation, under the same `id` (§4c).
- `src/lib/development-context/__tests__/persist-match-context.test.ts` (2 → 5 total): 3 new
  tests, all driving the real lineup → `rebuildActualTimeline`/`rebuildEventActualTimeline` →
  `persistMatchContextPack` pipeline — "Test A" (League) and "Test B" (Event) prove measurement-id/
  `computedAt` stability across a real idempotent replay, with Test A additionally proving the
  real Assistant Coach fingerprint is identical before/after; "Test E/§8" proves a player who
  loses every measurement for a match has it removed and their trends genuinely recomputed, via a
  deliberately-unreachable pre-seeded stale trend that can only be cleaned up if the
  affected-player fix actually took effect (§4c).
- `src/lib/development-context/__tests__/metric-derivation.test.ts` (+1 test): proves
  `actualPositionTimelineRef()`'s match-scoped identifier is intentional given genuinely
  multi-interval measurements, using the real derivation function (§4).
- New file `src/lib/development-context/materialization-equality.ts` (no dedicated test file —
  its one function, `canonicalJsonEqual`, is exercised indirectly by every test above that
  depends on correct content-equality detection; a dedicated unit test was judged redundant given
  that coverage).

Every new test across all five files/blocks above was independently verified to **fail** against
the pre-fix/pre-correction code (the original source reverted via `git stash`, the test re-run,
the predicted failure observed exactly as predicted, then the fix restored) — not merely written
and left to pass once.

All pre-existing tests in every touched file, and in every other file under `src/lib/ai/`,
`src/components/ai/`, `src/lib/development-context/`, `src/lib/evidence/`, and
`src/app/(app)/o/[orgSlug]/players/[playerId]/__tests__/`, pass unmodified. `npx tsc --noEmit`
clean. `npx eslint`/`npm run lint` clean on every touched file (3 pre-existing, unrelated warnings
in `compute-plan-integrity.ts`, unaffected by this PR). `npm run docs:check` / `npm run
terminology:check` clean. `npm run policy:verify` passes (arm64 `DRIFT` is the expected ARR-0037
advisory). Full `npm test` (both vitest configs) re-run end to end after all remediation changes:
653 test files / 7449 tests / 1 pre-existing skip (default config, +5 from this second remediation
round); 226 test files / 1496 tests (components config, unaffected). Zero failures.

### 15. Visual Authority

`NOT_APPLICABLE` — this PR's four production files
(`src/lib/ai/context/assistant-coach.ts`, `src/lib/development-context/recompute-player-trends.ts`,
`src/lib/development-context/persist-match-context.ts`,
`src/lib/development-context/materialization-equality.ts`) are all outside every watched prefix in
`scripts/visual-authority/classify.mjs` (`src/components/touchline/**`,
`src/components/matches/match-detail/**`, `src/app/dev/ui-lab/**`, `src/app/touchline.css`) —
confirmed directly against `APPLICABLE_PREFIXES`, not inferred from a green CI run alone. Every
other file this PR changes is a `.test.ts` file or this documentation file. No
`/visual-approve`/`/visual-reject` comment is posted by this PR.

### Classification

`ALREADY_CONFORMANT` (Gate F's original classification for the panel itself, preserved unchanged —
AU-A8 already confirmed this independently). **This PR's corrected, accurate summary — it no
longer claims "no production defect was found":**

**Four real production defects found and fixed across two remediation rounds, all in the
context/evidence-derivation layer beneath the already-conformant panel:**
- §4a — `buildAssistantCoachContext()`'s `normalizedContext` carried a volatile
  `generatedAt: new Date().toISOString()` field, hashed directly by `computeSourceFingerprint()`,
  which made every build of even byte-identical evidence produce a different source fingerprint —
  defeating the "reuse a review until relevant source state changes" contract and causing a
  redundant provider call (and a new superseding run) on every single trigger. Fixed by removing
  the field; also hardened four queries in the same function with stable secondary tiebreakers
  against a related, previously-unguarded tie-ordering risk.
- §4b — `recomputePlayerTrends()` persisted `DerivedTrend.sourceRefs` entries labelled
  `kind: "DERIVED_MEASUREMENT"` whose `id` was actually the match/event-match scope key, never the
  real `DerivedMeasurement.id` — a reference that could never resolve to the record it claimed to
  point at. Fixed by carrying each measurement's own real id through the trend's grouping and
  windowing.
- §4c (second remediation round) — `persistMatchContextPack()`/`recomputePlayerTrends()` both
  unconditionally deleted and recreated every row on every call, generating a new `id` even for
  genuinely unchanged evidence, which could still invalidate an Assistant Coach review (and
  dangle a hypothesis citation) through row-identity churn alone, after §4a had already fixed the
  *other* source of fingerprint instability. Fixed with an identity-preserving reconciliation
  (update in place when content differs, leave untouched when it doesn't, delete only what's
  genuinely obsolete) for both models.
- §4c (same round) — `persistMatchContextPack()`'s `affectedPlayerIds` was derived only from the
  newly computed drafts' own players, so a player who lost every measurement for a match (deleted
  by the same call) never had their trends recomputed to reflect that loss. Fixed by using the
  union of previously-existing and newly-computed players.

**Investigated and confirmed NOT a defect (same class of question, opposite answer, reasoning
shown rather than assumed):** `metric-derivation.ts`'s `actualPositionTimelineRef(scopeKey)` also
uses a match-scope key rather than an individual row id — but `ACTUAL_POSITION_INTERVAL` is, unlike
`DERIVED_MEASUREMENT`, a genuinely one-to-many reference kind in this domain (one measurement can
be computed from multiple intervals), so a match-scoped aggregate identifier is the intentional,
correct contract here, confirmed directly from the real derivation logic (§4).

**Three test-fidelity gaps found in this unit's own first-pass regression coverage and corrected:**
- §5 — the "trend even with zero measurements" test used a player already given measurements by an
  earlier test in the same file; its name's own claim was not actually true when it ran. Fixed with
  a dedicated, fresh fixture and an explicit precondition assertion.
- §4 — the actual-position-interval context test was renamed to state precisely that it proves
  context-projection pass-through, not independently-verified row-level provenance.
- §8 — the original D06-CONTRADICTION test cited one generic, fixture-fake ref while claiming "two
  observations disagree" in its statement text; it was renamed to state what it actually proves
  (a contradicting-only citation *shape* validates correctly), and a genuinely source-grounded
  two-real-record contradiction test was added separately.

**Confirmed, this PR (after the above fixes/corrections):**
- The real end-to-end evidence pipeline (facts/measurements/trends → context → provider →
  validation → persistence → loader → panel), traced and tested at the context-builder and
  runner-persistence layers for the first time, now including fingerprint stability, trend
  source-reference integrity, and evidence-record identity stability across real, idempotent
  recomputation.
- Tenant and player isolation of the context builder.
- Superseded/failed qualitative evidence exclusion.
- The precise `ACTUAL_POSITION_INTERVAL` citation boundary, including its own identifier semantics.
- Zero-hypothesis and multi-hypothesis persistence correctness.
- A provider failure can never create a successful run.
- The `DerivedTrend.eligible`-filter gap is investigated and found structurally inert (the sole
  writer always sets `eligible: true`) — not hardened defensively, since there is no reachable
  condition to test a hardening fix against.
- The schema-valid / reference-valid / substantively-evidence-supported distinction (§7), stated
  precisely: production guarantees the first two, not the third, and this PR does not claim
  otherwise or attempt to close that gap with new validation machinery.
- Automatic contradiction *detection* does not exist in this pipeline; contradiction *carrying and
  display* does (§8), now proven with genuinely disagreeing real sources, not only a citation-shape
  fixture — stated as two different capabilities, not conflated.

**Incomplete or independently tracked — not claimed as conformant:**
- Navigable evidence-source inspection: issue #845, owned by AU-D6b.
- Distinct OFF/EMPTY/ERROR/STALE presentation states, including `NoDefensibleHypothesis`: issue
  #846, owned by AU-D6b.
- Concurrent-promote mutation safety: issue #890, disclosed by AU-A8, not touched here.
- Substantive (level-3) evidence-claim validation: structurally absent from production; no new
  validation service introduced per this unit's own non-goals.
- Automatic contradiction detection: does not exist; not built here.
- Production browser-level responsive/accessibility verification of the Development tab: still
  absent (AU-A8's own disclosed, pre-existing, whole-page gap), unchanged by this PR.
- A player whose trends are never recomputed again after this PR ships would keep any
  previously-malformed `sourceRefs` (§4b) until their next real recompute — self-healing on next
  write, not retroactively corrected by this PR, no backfill shipped.
- Concurrent recomputation of the identical match or player (two overlapping calls racing each
  other) was investigated and found to be a pre-existing, unaddressed property of this pipeline,
  not a new gap introduced by §4c's fix — no new locking/serialization was added, per the brief's
  own instruction not to add one without a demonstrated race.

**Remaining limitations**

- `AU-D6b` (evidence-source inspection, honest insufficiency states) remains entirely unimplemented
  — not started, not partially started, by this PR.
- Issue #890 (concurrent-promote race) remains open.
- No production Playwright coverage exists for Player Detail's Development tab / Assistant Coach
  region — unchanged, pre-existing, whole-page gap.
- The inline duplication of `qualitative-evidence-service.ts`'s `ACTIVE_RUN_FILTER` shape inside
  `assistant-coach.ts` (§6) is a minor, non-behavioral DRY observation, not fixed in this PR —
  `ACTIVE_RUN_FILTER` is not currently exported, and exporting it solely for this one additional
  call site was judged outside this unit's bound.
- No backfill for pre-fix `DerivedTrend.sourceRefs` rows exists; they self-heal on next recompute
  (§4b/§4c).
- Concurrent recomputation of the identical match/player remains an unaddressed, pre-existing
  property of this pipeline (§4c) — disclosed, not fixed, not a new gap this PR introduces.

**Recommended next G1 unit:** per `DEPENDENCY_GRAPH.md`, the remaining Gate F G1 units are
unstarted; this record does not pick the next one.

## `AU-E1` — League temporal orientation

**Status (2026-12-11 reconciliation):** `MERGED` as [#893](https://github.com/lagebj/matchboard/pull/893) @ `525dd962c723afcae7afccd023095d2aa82f646c`. This reconciliation only updates the status to reflect the merge that has since happened — the `PARTIAL` verdict, the item 15 planning-integrity correctness limitation, issue [#894](https://github.com/lagebj/matchboard/issues/894), and the unverified authenticated-browser claim (item 13) are unchanged and are not upgraded by the merge itself.

**Remediation round:** independent review of this PR's original HEAD found the record's domain
conformance claim was too strong given the planning-integrity failure-fallback limitation (see
item 7/15), and two documentation contradictions (AU-D6a's own detailed-section status line still
read pre-merge; this section's PR link was a placeholder). Items 5-7, 15, and 18 below are the
corrected text; the conformance table in item 18 replaces the single "Domain: PASS" line this
section originally carried. GitHub issue
[#894](https://github.com/lagebj/matchboard/issues/894) now tracks the real fail-visible fix as
separate follow-up work.

**1. Gate F classification:** `ALREADY_CONFORMANT` (`PRODUCTION_ADOPTION_MATRIX.md`): E01 contains
zero new or directional presentation; the approved UI Lab candidates reuse the real production
view model and components directly. This unit is verification-first, not a presentation rewrite,
per the G1 kickoff brief.

**2. Design authority status:** `OWNER_APPROVED*` (`DESIGN_AUTHORITY_REGISTER.md`) — reconstructed
from PR #854 (ADR-0161 visual review pipeline). The manifest lacks `sourcePr`, so the authority
tooling independently reports `UNVERIFIABLE`. That distinction is preserved as-is here: this PR
does not convert the reconstructed approval into a newly verified owner approval, and does not
modify `candidate_manifest.json` or `capture-attestation.json`.

**3. Production route and component ownership:** confirmed against the real source, matching the
intended chain exactly, with no second temporal classifier and no new selection-state store:

```text
/o/[orgSlug]/fixtures/page.tsx  (auth only — requirePageActorContext)
  -> FixturesPage (fixtures-page.tsx)
       - fetchFixturesOverview() data fetch
       - ?season=&round= read/write via searchParams + router.push (real browser history,
         scroll: false) — the URL is the sole selection authority, no parallel client store
       - fixturePopulateAllAction wiring
  -> buildLeagueOperatingViewModel() (league-view-model.ts)
       - pure, DB-free: period resolution, temporal classification, resolveDefaultFocus(),
         closure classification, operational attention, rail construction
  -> LeagueSurface (+ league-season-rail / league-focused-round / league-operational-match-row /
     league-history-rounds)
```

**4. Actual data path:** `fetchFixturesOverview()` → `getFixturesOverview(ctx.orgFilter)`
(`src/domain/fixtures/service.ts`). Organisation isolation is enforced at the Prisma query root
(`where: { organisationId }`); no separate code path can cross organisations. Match lifecycle
state (scheduled/cancelled/played-awaiting-report/incomplete/completed/live/tactics-missing) is
derived from canonical persisted state only — `reportState` starts at `NO_REPORT` and is only
overridden to `DRAFT_REPORT_INCOMPLETE`/`COMPLETED` when a real `PostMatchReport` row exists with
non-null goals (service.ts:211-230); a missing report can never present as 0-0, and `CANCELLED`
status is read through verbatim and checked first in `resolveMatchIssue()`
(league-view-model.ts:277-324), before any report/planning check, so a cancelled match can never
present as completed. Planning-integrity signals come from the real, unmodified
`computeRoundPlanIntegrity()` and are attributed match-id-first, then team-id, otherwise left
round-level (service.ts:165-180) — never reassigned to an arbitrary match for presentation.

**5. Mid-season scenario verdict (`GATE-E-W1-E01-MID-SEASON`): PASS for temporal classification,
round-focus rules, and fixture-mounted presentation; PASS for planning-integrity correctness only
when computation succeeds; NOT INDEPENDENTLY VERIFIED (authenticated browser).** Current-round
identity, operational attention without loss of temporal identity, the cancelled-match-with-real-
reason case, the empty-rail-week case, and the historical Final/Needs-closure distinction are all
covered by real Chromium assertions in `e2e/ui-lab-gate-e.spec.ts` (`describe("E01 —
mid-season...")`, `describe("E01 — period navigation...")`), plus unit coverage in
`league-view-model.test.ts`. Those Playwright assertions run against the real, unmodified view
model and components, but through the **unauthenticated UI Lab mount**
(`/dev/ui-lab/gate-e/e01-league-temporal-orientation`), not the live `/o/<orgSlug>/fixtures` route
— see item 13. **Qualification:** the approved MID-SEASON fixture's "current round with real
attention (BLOCKED signal)" assertion exercises the normal, successful
`computeRoundPlanIntegrity()` path only — it does not exercise, and is not evidence for, the
computation-failure/zero-fallback path covered in item 7/15 and issue
[#894](https://github.com/lagebj/matchboard/issues/894). The operational-attention evidence here is
accurate precisely when integrity computation succeeds, which is the common case but not the only
one in production.

**6. Season-closed scenario verdict (`GATE-E-W1-E01-SEASON-CLOSED`): PASS for temporal
classification, round-focus rules, and fixture-mounted presentation; NOT INDEPENDENTLY VERIFIED
(authenticated browser).** `e2e/ui-lab-gate-e.spec.ts`'s
`describe("E01 — season closed...")` and `league-view-model.test.ts`'s past-needs-closure/
most-recent-past fallback tests (lines 106-150) confirm: no round is labelled `CURRENT_ROUND` when
none is scheduled/current, the current-week rail marker is never invented, a real needs-closure
round receives focus over a more-recent-but-already-final round, and history remains inspectable.
A new regression test (added by this PR, `league-view-model.test.ts`) confirms a round whose only
matches are `CANCELLED` is neither `CURRENT_ROUND` nor `NEEDS_CLOSURE` — it falls through to the
honest `UNSCHEDULED`/no-active-work path rather than fabricating either state.

**7. Temporal and closure-state verification:** `classifyTemporal()` buckets purely from real match
kickoffs mapped to the Europe/Oslo display week (`getDisplayIsoWeekKey()`), never from
`MatchRound.name` or status, so no round can be mis-classified from naming/ordering alone.
`resolveDefaultFocus()`'s tie-break (actionable-work-first, then earliest kickoff, then round-id)
means a current round containing a blocked match is never demoted by a generic "needs attention"
label — operational attention and temporal identity are independently tracked fields, confirmed by
a new regression test added by this PR covering two simultaneously-`CURRENT` rounds. **One real,
disclosed-not-fixed limitation:** `getFixturesOverview()` computes its own server-side `now`
(`service.ts:49`) to set each `FixturePeriod.isCurrent`, while `FixturesPage` independently computes
a fresh client-side `new Date()` (`fixtures-page.tsx:65`) for the view model's round-level temporal
classification. These are two unsynchronized clock reads (different machines, different instants,
no shared value in `FixturesOverview`). In the ordinary case they agree; around a real device-clock
skew, or a browser tab left open across a week boundary without a refetch, the selected-period and
current-round signals could genuinely disagree. Fixing this well requires carrying the server's
`now` through `FixturesOverview` to the client — a contract-shape change that reaches beyond a
"small fix to a demonstrated defect" (no failing scenario demonstrates it today, only direct code
reading) and risks exactly the "new global clock abstraction" scope boundaries (§17) warn against
introducing without a demonstrated defect. **Disclosed as a conformance limitation, not fixed,
unchanged by the remediation round** (not upgraded to a proven defect — no real reproduction
exists, only direct code reading). A second, separate disclosed limitation — the planning-
integrity computation-failure zero-fallback — is covered in item 15, and is the reason item 18's
overall domain conformance is `PARTIAL` rather than `PASS`.

**8. Round-focus resolution:** `resolveDefaultFocus()` (`league-view-model.ts:474-529`) matches the
approved 6-step precedence exactly — current scheduled round (tie-break: actionable work, then
earliest kickoff, then round id) → next future scheduled round (earliest kickoff, then round id) →
most recent past round needing closure (latest kickoff descending) → most recent past round (same)
→ unscheduled fallback (round id) → no focus. All comparators are pure/deterministic; confirmed by
existing tests plus three new regression tests added by this PR: a round id valid in a *different*
period/season is ignored (falls back to the active period's own default, never leaking across
periods and never silently switching the active period); a round whose only matches are cancelled
never fabricates `CURRENT`/`NEEDS_CLOSURE`; and the actionable-work tie-break when two rounds are
simultaneously `CURRENT`.

**9. URL selection and context restoration:** `?season=<id>&round=<id>` are read via
`useSearchParams()` and written via `router.push()` (never `router.replace()`), confirmed by
reading `fixtures-page.tsx:41-58` — every selection change is a real browser-history entry, so
native Back/Forward restores prior `season`/`round` values through Next.js's own router, with no
parallel client-only selection state to drift from the URL. Period switching clears `round`
unconditionally (`setQueryParams` only ever receives an explicit `round: null` from the period
handler — confirmed, no per-period memory exists). This exact mechanism (direct URL load, browser
Back, keyboard operability, period-switch round-clearing) already has real Chromium assertions
against the UI Lab mount in `e2e/ui-lab-gate-e.spec.ts`'s `describe("E01 — selected-context
restoration (XR-T01...")` and `describe("E01 — period navigation...")` blocks — not re-duplicated
by this PR. Invalid/cross-period round ids: `buildLeagueOperatingViewModel()` never crashes or
leaks cross-period data on an invalid/foreign `selectedRoundId` — confirmed by existing tests plus
this PR's new "round id belongs to a different period" regression test; the fallback silently
resolves the active period's own default focus rather than preserving, replacing, or surfacing the
invalid id in any way.

**10. Cancelled-match and incomplete-report behavior:** see item 4 — confirmed honest in both
service and view model, with existing + new regression coverage (`resolveMatchIssue` cancelled-
precedence tests, the new cancelled-only-round regression test).

**11. Contextual action behavior:** `fixturePopulateAllAction` gating in `fixtures-page.tsx` is
exactly three states — focused-round primary action when `focusedRound.needsGeneration`, season-
level secondary action when the season (but not the focused round) still has `NOT_GENERATED`
rounds, and absent otherwise (lines 110-217) — confirmed matching the required UI contract. The
server action itself (`actions.ts:43-65`) always calls `requireActorContext()` then
`verifyLeagueSeasonOrgAccess()` before any mutation, independent of UI gating — deny-by-default,
server-side, unchanged by this PR.

**12. Responsive and accessibility findings:** the approved reference widths/themes are exercised
by the existing `describe("E01 — responsive layout"...)` block in `e2e/ui-lab-gate-e.spec.ts`
(desktop-width-not-UI-Lab-narrow-column assertion) and the component test suite
(`league-season-rail.test.tsx`, `fixtures-page.test.tsx`). This PR adds one new regression test to
`league-season-rail.test.tsx`: real keyboard operability (ArrowRight moves focus to the next
*interactive* slot, skipping `EMPTY` ones, and Enter activates it) — closing the gap between the
existing UI-Lab-level reachability proof and an actual focus/activation assertion at the component
level. Full desktop/mobile/narrow/dark/light matrix re-capture was not re-run by this PR (no visual
change is made; see item 17) — the existing accepted captures remain the reference.

**13. Actual authenticated browser-verification status: NOT PERFORMED.** All real-browser (Chromium
Playwright) E01 coverage in this repository today runs against the unauthenticated UI Lab mount
(`/dev/ui-lab/gate-e/e01-league-temporal-orientation`), not the live `/o/<orgSlug>/fixtures` route —
confirmed by reading `e2e/ui-lab-gate-e.spec.ts`'s own header comment and `BASE` constant. This PR
does not claim otherwise. An actual authenticated production-route check would require a deployed
Vercel Test-slot preview for this PR's branch (per the `live-verify-via-vercel-curl-test-agent`
pattern — org slug `test-club-a`, persona `coach-all-a`), which does not exist until this PR is
opened and its preview deploys; it was not performed in this authoring session. This PR therefore
distinguishes, per the task's own requirement: (1) domain/view-model tests — PASS; (2) fixture-
mounted/UI-Lab browser tests — PASS; (3) actual authenticated production-route browser
verification — **UNVERIFIED, not claimed**.

**14. ARR-0035 (unscoped `/matches/<id>` / `/rounds/<id>` links):** unchanged by this PR. Confirmed
still present in the real view model's generated hrefs and still exercised by
`e2e/ui-lab-gate-e.spec.ts`'s `describe("E01 — navigation continuity (ARR-0035...")` block, which
proves the bare paths still resolve through the real auth boundary rather than 404ing or leaking
cross-org data. No repository-wide URL migration is performed here; ARR-0035 remains the owning
record for eventual remediation.

**15. Defects found and fixed / disclosed:**
  - **Correctness limitation, logged but not fixed (remediation round correction):**
    `getFixturesOverview()`'s plan-integrity computation failure path (`service.ts:150-163`)
    silently treats any `computeRoundPlanIntegrity()` exception identically to a genuinely clear
    round (zero blockers/decisions) — this is a real **correctness** limitation, not merely an
    observability gap, because the resulting `readinessState` can present as `READY` for a round
    that was never actually verified. This PR replaces the original `console.error` with the
    repository's established structured logger (`src/lib/logger.ts`, matching the existing
    `computeRoundPlanIntegrity` failure-handling precedent in
    `src/app/(app)/o/[orgSlug]/rounds/build-round-item.ts:72`): `logger.error({ roundId,
    organisationId, err, fallback: "ZERO_BLOCKERS_AND_DECISIONS" }, ...)`. A new regression test,
    `src/domain/fixtures/__tests__/service.test.ts` → "logs a planning-integrity failure while
    retaining the known zero-blocker fallback", forces a real `computeRoundPlanIntegrity()`
    rejection for one DB-backed round (via a narrow mock of only that dependency, not the
    fixtures service) and proves: the failure is attempted and logged with the correct
    `roundId`/`organisationId`/`err`/`fallback` marker; the service continues with the zero
    fallback; the resulting round can present as `READY` despite the failed verification (this is
    documented as the known limitation itself, not asserted as correct); and the other,
    unaffected, real round in the same fixture still processes normally and is not logged as
    failed. **No behavior, presentation, or calculation changes** — the round still presents as if
    clear. **GitHub issue [#894](https://github.com/lagebj/matchboard/issues/894)** now tracks the
    real fix: the League presentation contract needs a third, honest "could not verify" state,
    distinct from "verified, no blockers" and "verified, with blockers" — out of this unit's scope
    (§17: "no new planning-integrity calculations"), so not implemented here.
  - **Disclosed, not fixed, unchanged by this remediation round:** the dual-clock inconsistency in
    item 7 — not upgraded to a proven defect, no real reproduction exists.
  - **Disclosed, not fixed:** ARR-0035 (item 14) — pre-existing, independently tracked, no
    cross-app navigation changes made here.
  - No other AU-E1-owned defect was found; everything else checked (default-focus precedence,
    signal-ownership attribution, cancelled-match/missing-report handling, action gating,
    authorization) matched the approved contract on direct inspection.

**16. Tests and validation results:** see the PR description for exact command output. New
regression tests added: `league-view-model.test.ts` (+3: cross-period round id ignored,
cancelled-only round not fabricated as current/needs-closure, actionable-work tie-break between two
`CURRENT` rounds), `league-season-rail.test.tsx` (+1: real keyboard ArrowRight/Enter operability),
and `service.test.ts` (+1, remediation round: planning-integrity-failure logging/fallback
regression, item 15). No existing test was weakened or deleted.

**17. Visual Authority decision:** no shared visual component, UI Lab candidate, or
`candidate_manifest.json`/`capture-attestation.json` is touched by this PR — only tests, one
logging line in `service.ts`, and documentation change. Per ADR-0159, this is expected to classify
as the gate's own `NOT_APPLICABLE`/non-triggering outcome, but that classification is read from the
actual Visual Authority workflow run on the PR's HEAD commit, not assumed — see the PR description
for the real recorded result. This record does not self-approve and does not post
`/visual-approve`/`/visual-reject`.

**18. Final adoption-unit verdict: `PARTIAL`** (corrected in the remediation round — the original
record's single "Domain: PASS" line was too strong given the real correctness limitation in
item 15; it is replaced by the split table below):

| Area | Verdict |
|---|---|
| Temporal classification & round-focus rules (`classifyTemporal()`, `resolveDefaultFocus()`) | `PASS` |
| URL selection/navigation contract (for verified behavior — item 9) | `PASS` |
| E01 fixture-mounted presentation (UI Lab mount, Chromium + component/unit tests) | `PASS` |
| Planning-integrity correctness when computation succeeds | `PASS` |
| Planning-integrity correctness when computation fails | `PARTIAL` — zero-fallback can present as `READY` without verification (item 15, issue [#894](https://github.com/lagebj/matchboard/issues/894)) |
| **Overall domain conformance** | **`PARTIAL`** |
| Authenticated production-route browser verification (`/o/<orgSlug>/fixtures`) | `UNVERIFIED` — not performed in this session (item 13); no deployed Test-slot preview existed for this PR's branch |
| **Overall AU-E1 verdict** | **`PARTIAL`** |

The dual-clock limitation (item 7) and ARR-0035 (item 14) remain disclosed, not fixed, and are not
treated as blocking this verdict — they are genuine but narrow/pre-existing items, not failures of
the MID-SEASON or SEASON-CLOSED acceptance scenarios themselves. The planning-integrity
computation-failure limitation (item 15) is the one item that moves overall domain conformance from
`PASS` to `PARTIAL`: it is a real correctness gap (not just an observability gap), now logged and
regression-tested, with its actual fix tracked separately in issue
[#894](https://github.com/lagebj/matchboard/issues/894) rather than implemented in this PR.

## `AU-B3a` — League Match Details conformance

**Status (2026-12-11 reconciliation, from AU-E3):** `MERGED` as [#895](https://github.com/lagebj/matchboard/pull/895) @ `720efdea3f2274eb657e8f44912124da2338d6c4`, merged December 11, 2026. The row and the line below previously read `IMPLEMENTED_AWAITING_REVIEW` because they were written in that same PR, before merge — this reconciliation only updates the status to reflect the merge that has since happened (mirroring the same correction already applied to `AU-A2`/`AU-D2`/`AU-D5` above); it adds no new verification claim beyond what the PR's own record (below) already stated.

**Remediation round:** independent review of this PR's original HEAD (`34dfd4d9b87d893297e767c33446e738d93bc3c1`) found three findings: (1) navigation/return-context continuity was asserted on the strength of `?tab=` rendering assertions alone, with no real control activated and no rendered link's actual `href` inspected; (2) the overall verdict reported `PASS` despite authenticated-browser and some responsive/accessibility dimensions being explicitly `UNVERIFIED` in the same section; (3) the cross-organisation database test was described in terms that implied broader authentication/authorization coverage than a mocked actor context actually provides. Items 5, 11, 13, 14, 15, 16, and 18 below are the corrected text — the conformance table in item 18 replaces the original single `PASS` line. No production code changed in this round; all changes are new test coverage plus documentation accuracy corrections.

**1. Gate F classification:** `ALREADY_CONFORMANT` (`PRODUCTION_ADOPTION_MATRIX.md`,
`PRODUCTION_CONTRACTS.md` §`AU-B3a`): "Real production route already exists." This unit is
verification-first, not a presentation rewrite, per the G1 kickoff brief — identical framing to
`AU-A1`/`AU-D2`/`AU-D6a`/`AU-E1`.

**2. Design authority status:** `OWNER_APPROVED` (`DESIGN_AUTHORITY_REGISTER.md` gate-b-w3 table) —
a live, tool-verified approval (`visual-authority:status` direct run, `PR_COMMENT`-sourced), not the
asterisked `OWNER_APPROVED*` reconstructed tier several other Gate G units carry. `VISUAL_VS_CURRENT.md`
classifies both `B06-LEAGUE-BEFORE` and `B06-LEAGUE-AFTER` as `CONFIRMS_SHIPPED_BASELINE` — explicitly
not `DESIGN_PROPOSAL` (that classification applies only to the Event candidates in the same wave) —
with its own stated intent: "this wave's job for League is to hold it still as the comparison
baseline." `BLOCKERS.md` found no comparable production bug on the League side during that wave's
audit (contrast Event, which surfaced three real bugs). This PR does not modify
`candidate_manifest.json` or `capture-attestation.json`.

**3. Scope boundary — League only:** `AU-B3a` covers only the League Match Details route. The B06
register also contains `B06-EVENT-BEFORE`/`B06-EVENT-AFTER`, which are reference material for
cross-origin coherence, not an implementation target here — Event Match Details is a separate,
`NOT_STARTED` unit (`AU-B3b`, `PRODUCTION_CONTRACTS.md`: `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED`,
ADR-0168, ships with `AU-E2a`). This PR introduces no Event Match Details route, modifies no Event
Match Report behavior, and does not touch shared Live Reporting for visual symmetry.

**4. Production route and component ownership:** confirmed against the real source, matching the
intended chain exactly, with no second lifecycle classifier anywhere:

```text
/o/[orgSlug]/matches/[matchId]/page.tsx  (auth: requirePageActorContext + setTenantOrganisationId;
  every read scoped by ...orgWhere / ctx.organisationId)
  -> deriveMatchLifecycleStatus() (src/lib/selection/planning-boundary.ts)
  -> deriveMatchDetailSurfaceState() (src/lib/matches/match-detail-view-model.ts)
  -> MatchDetailShell (match-detail-shell.tsx)
       - reads/resolves ?tab= via match-detail-tabs.ts
       - primary action via resolveLiveReportingPrimaryAction()
         (src/lib/live-match/live-reporting-primary-action.ts) — the one canonical
         "what should the coach do next" resolver, ADR-0152 §2
  -> BeforeMatchOverview | AfterMatchOverview
```

Live Reporting (`/matches/[matchId]/live`, `/live/follow`) and Post-Match Report
(`/matches/[matchId]/post-match`) are confirmed structurally separate route directories from Match
Details' own `page.tsx` — Live Reporting is never embedded in Match Details, and Post-Match Report is
never folded into the AFTER Overview.

**5. Canonical match identity:** `prisma/schema.prisma`'s `Match` model carries every required
identity field — `id`, `organisationId`, `teamId`, `opponent`/`opponentTeamId`, `startsAt`,
`homeAway`, `matchType`, `gameFormat`, and `matchRoundId` → `leagueSeasonId` — all read directly by
`page.tsx`'s own `db.match.findUnique` query, nothing fabricated or inferred. A new regression test
(`src/app/(app)/o/[orgSlug]/matches/[matchId]/__tests__/match-detail-page-identity.test.ts`) proves,
against a real disposable Postgres database:
  - the same `matchId`/`teamId`/`opponent` are returned as the lifecycle moves from `planning_open`
    (BEFORE) to `done` (AFTER) on the same match row;
  - a cancelled match whose kickoff time has already passed stays on the BEFORE composition with
    `lifecycleStatus: "cancelled"` — never represented as played;
  - a live match stays on the BEFORE composition with a non-null `livePrimaryAction` derived from the
    canonical resolver;
  - the route's own organisation-scoped `db.match.findUnique({ where: { id, ...orgWhere } })`
    filter does not return another organisation's match under a mocked actor context — the route
    throws the established `notFound()` path, not a 500 or a silent cross-tenant leak;
  - a nonexistent match id produces the same `notFound()` behavior.

**Scope correction (remediation round, Finding 3):** the cross-organisation case verifies the
*data-access* boundary — given an already-resolved actor context for organisation A (supplied
directly by `mockAuthContext()`, the same mock every action/page test in this codebase uses), the
route's own query never returns organisation B's match. It does **not** exercise the real
`requireActorContext()`/`resolveOrgFilterForUser()` authentication or membership-resolution chain
that produces that actor context in production — that chain has its own separate, real-chain
coverage in `src/lib/auth/__tests__/actor-context.test.ts` (which imports and calls the real
`actor-context.ts` functions directly). The original record described this as "cross-organisation
isolation"/an "IDOR" test without that distinction; this is corrected here, and in the test's own
file header and test title
(`match-detail-page-identity.test.ts`), not weakened or removed — all five original tests are
retained unchanged in behavior.

This is the single most load-bearing new evidence in this PR: before it, **no test exercised
`page.tsx` itself** — only the pure domain/view-model layer
(`match-detail-view-model.test.ts`, `match-detail-tabs.test.ts`, `planning-boundary.test.ts`) and leaf
components with manually fabricated props. A render test supplying fabricated props proves only that
a component accepts those props, not that the real server route supplies correct data — this PR adds
the missing route-level boundary proof, scoped as corrected above.

**6. Lifecycle resolution:** `deriveMatchDetailSurfaceState()`
(`src/lib/matches/match-detail-view-model.ts`) maps `played | report_incomplete | done → AFTER` and
`planning_open | planning_closed | live | cancelled → BEFORE` — exactly the required mapping, with an
explicit doc comment stating `live` and `cancelled` deliberately stay on BEFORE. No second lifecycle
classifier exists in any presentation component. `deriveMatchLifecycleStatus()`
(`src/lib/selection/planning-boundary.ts`) gates report-status authority on a real `startsAt <= now`
kickoff check (`hasMatchKickedOff`), not the coarser `hasLeagueMatchPassed()` display-day boundary —
its own doc comment documents the real 2026-09-17 production incident this distinction fixed
(a pre-kickoff absence note could seed a DRAFT report and make an unplayed match read as "Full time").

**7. B06-LEAGUE-BEFORE scenario verdict: PASS (component-level and route-level), UNVERIFIED
(authenticated browser).** `BeforeMatchOverview`'s composition (`MatchIdentityCard` +
`MatchPreparationWidget` → `MatchOpponentMemory` → `MetricStrip` → `MatchTacticsPanel` (real planned
lineup, `planningEditable={!isCancelled}`) → `PlannedPlayingTimePanel` → coaching-intent/match-format
grid) matches `CURRENT_STATE_AUDIT.md`'s component table exactly. The primary action ("Start live
reporting") only renders when `surfaceState === "BEFORE" && canLiveReport`
(`match-detail-shell.tsx`), confirmed by a new regression test
(`match-detail-shell.test.tsx` → "shows the primary live-reporting action only on BEFORE with
canLiveReport..." / "hides the primary action when canLiveReport is false even on BEFORE"), with its
label derived from `describeLiveReportingEntryPointLabel()` over the canonical resolver's output —
never inferred independently from `isLive`. `canStartLiveReporting()`
(`src/lib/matches/can-live-report.ts`) gates the underlying capability; its own doc comment documents
a real 2026-09-09 incident (a coach manually typing `/live` because the prior gate was too narrow).
Preparation state derives from real selection/lineup booleans
(`squadSelectedCount`/`hasLineup`/`hasPlannedRotation`), never an independent readiness score; rotation
is optional and does not block the match from being considered prepared. Planning-closed/cancelled
editability already follows `planning-boundary.ts`'s rules, confirmed by direct read — no UI-only
protection substitutes for server-side enforcement (`cancelMatchAction`/`reopenMatchAction` are real
server actions, independent of what the shell shows).

**8. B06-LEAGUE-AFTER scenario verdict: PASS (component-level and route-level), UNVERIFIED
(authenticated browser).** `AfterMatchOverview`'s composition (result header → `MatchTimelineList`
(capped, with a "show all" link to the Events tab) → key-figures `MetricStrip` (goals/players-used/
assists/substitutions/position-changes/observations only — never possession/xG/shots/cards/rating/
Player of the Match) → player involvement → read-only `MatchTacticsPanel` ("Final lineup (as
planned)") → `PlanVsRealityPanel` → `MatchFlowPanel` → coaching-intent review + Advisor panel →
reflection/notes/report-status) has **no mutation controls anywhere**, confirmed by direct read — a
read-only completed Overview never enables report mutation. `matchPresentationPhase()`
(`src/lib/matches/match-presentation.ts`) derives phase from lifecycle alone, never from score
presence; `outcomeLabel`/`resultOutcomeForOwnTeam` stay gated to `phase === "final"`, so a draft
report's visible score is never paired with a confirmed Win/Draw/Loss claim (issue #853, already
fixed, re-confirmed unbroken here, and independently covered by `match-identity-card.test.tsx`'s own
"report_incomplete (draft) match: never shows FT" regression). The new route-level identity test
(item 5) asserts the recorded score is the canonical `PostMatchReport` fact, not reconstructed from
event rows, by attaching a `LOCKED` report with zero `Goal`/`LiveMatchEvent` rows and confirming
`afterData.homeGoals`/`awayGoals` still return the report's own values.

**9. Timeline and event-coverage behavior:** `get-match-detail-after-data.ts`'s `buildMatchTimeline()`
prefers canonical `LiveMatchEvent` rows over report `Goal` fallback, never both — confirmed by direct
read ("never show the same goal twice"). Reversed events are excluded via a dedicated
`EVENT_REVERSED`/`correctsEventId` filter. `minuteLabel` computation has one disclosed, pre-existing,
non-fabricated simplification (no period-duration offset added after period 1) — carried forward here
as a known, non-blocking limitation, not newly introduced or newly fixed by this PR.
`firstTimeCanonicalPositions` is derived strictly from real `ActualPositionInterval` history, never
invented. None of this required a code change for AU-B3a — it was already correct.

**10. Incomplete versus completed reporting:** Post-Match Report
(`/matches/[matchId]/post-match`) is confirmed structurally separate from Match Details' own route.
`AfterMatchOverview`'s report-status tri-panel links via `postMatchHref`, with label text distinguishing
"Continue report" from "View full report" depending on whether the report is `LOCKED` — confirmed by
direct read. No mutation path exists through the read-only completed Overview (item 8). Broader
Post-Match Report workspace behavior remains owned by B05/B08, unchanged by this PR.

**11. Navigation and context continuity (remediation round, Finding 1 — rewritten):** the original
record collapsed three distinct guarantees into one navigation `PASS`. They are corrected and
separated here:

**A. Tab selection (inside Match Details, same match).** `match-detail-tabs.ts`'s
`resolveMatchDetailTab()` falls back to the active surface's default when a requested tab is
invalid or valid only in the other surface — now verified two ways, not one. The original record
only asserted *rendered content* for a given `?tab=` value (proving the resolver's pure output,
already covered by `match-detail-tabs.test.ts`). This round adds real interaction coverage in
`match-detail-shell.test.tsx` using the shell's actual `TabRail` `<button>` controls (the `pill`
variant renders plain buttons, not an ARIA tab/tabpanel pattern) via
`@testing-library/user-event`: clicking a real BEFORE tab control (`"Rotations"`) and a real AFTER
tab control (`"Events"`) each trigger exactly one `router.replace()` call with the expected
`?tab=` destination, `{ scroll: false }`, and unrelated existing query parameters preserved;
focusing a tab control and pressing Enter produces the identical navigation call (keyboard
parity); and the two existing fallback-rendering tests now additionally assert
`expect(mockReplace).not.toHaveBeenCalled()` — an invalid or cross-surface `tab=` value is
rendered as the default but is **not** canonicalized out of the URL by any automatic
`router.replace()`, a behavior now recorded accurately rather than left unstated. `PASS`.

**B. Workspace navigation (Match Details → Live Reporting / Post-Match Report, same match).**
Verified by inspecting the real rendered link `href`, not just the link's visible label: the
primary "Start live reporting" action (rendered directly by `match-detail-shell.tsx`, not inside
`BeforeMatchOverview`) targets `/o/<orgSlug>/matches/<matchId>/live` for the exact organisation
and match under test. The Post-Match Report link lives inside `AfterMatchOverview`, which
`match-detail-shell.test.tsx` mocks for its own isolation — its real, unmocked `href` is verified
in a new `after-match-overview.test.tsx` test instead ("links 'View full report'/'Continue
report' to the exact postMatchHref it is given"), confirming both report-status labels point to
the same `postMatchHref` the route constructs. `PASS` for both destinations, each carrying the
correct organisation and match.

**C. Return-context restoration (Match Details → League, and back).** This is the one dimension
that does **not** reach `PASS`. Two distinct mechanisms exist and must not be conflated:
  - *Browser Back*: native history-based restoration of whatever League URL (including any
    `?season=&round=` the coach had selected) the browser actually navigated from. This is
    plausible given the League page's own `router.push()`-based URL selection (see AU-E1 item 9),
    but it has not been verified in a real browser in this PR — it is `UNVERIFIED`, not assumed
    from source reading.
  - *Breadcrumb*: `match-detail-shell.tsx`'s own `<MatchDetailHeader breadcrumbHref={orgUrl("/fixtures")}>`.
    A new test (`match-detail-shell.test.tsx` → "renders the breadcrumb as a plain link to the
    League root") confirms its actual destination: a plain link to `/o/<orgSlug>/fixtures`,
    carrying no `season`/`round` parameter at all. The League page then applies its own
    `resolveDefaultFocus()` logic (AU-E1 item 8) rather than reopening the coach's prior
    selection. This is real, existing, unchanged production behavior, now accurately recorded —
    not a defect, and not something this PR modifies. Introducing a
    `?season=&round=`-carrying breadcrumb, or a new navigation-state store, to make this dimension
    read as restored would be new navigation behavior invented to satisfy an assumption about the
    B06/XR-S01/XR-V02 contract, not a demonstrated contract violation — out of this unit's scope
    (§13 of the remediation brief), so not done here. If breadcrumb-level restoration turns out to
    be a real, approved requirement, that is a separate navigation decision for a future unit, not
    a silent reinterpretation made here.

ARR-0035's original fixed scope (2026-08-29) named the former monolithic `match-detail.tsx` (since
replaced by the current shell architecture); its still-open residue list names
`match-tactics-panel.tsx`, not any file under `match-detail/`. Every `href` inside
`match-detail-shell.tsx` and its tab content resolves through `useOrgUrl()`/`orgUrl()` — confirmed
by a direct grep for bare `href="/..."` across `src/components/matches/match-detail/*.tsx`, which
returned no matches. For this specific surface, ARR-0035 appears already resolved — this PR does
not reopen or expand that ARR, and does not claim to resolve it repository-wide. The shell
intentionally uses `router.replace()` for tab selection (confirmed, unchanged by this PR) — not
altered, per the brief's explicit instruction not to change this without first understanding the
distinction from ordinary `router.push()` navigation.

**12. Information ownership:** `THREE_PART_EXPERIENCE_CONTRACT.md` confirms only the Fact tier
(identity, lineup, attendance, goals/assists) is exercised by the B06 League scenarios — no
Deterministic evidence, Coach observation, or Assistant Coach hypothesis presentation is in scope.
This PR does not touch Assistant Coach presentation, AI insight generation, or player evidence
calculations anywhere in the Match Details surface.

**13. Responsive and accessibility findings (remediation round, Finding 2 — scope corrected):**
describing the exact tested subset rather than a blanket claim. `MatchIdentityCard`'s module doc
comment documents two prior real narrow-width regressions (score wrapping, then team-name
truncation colliding with same-club team-name pairs), both already fixed and covered by
`match-identity-card.test.tsx`'s own regression suite (same-club-suffix pairs, long-name
line-clamp instead of truncation) — that specific component, at that specific dimension, is
`PASS`. New coverage added this round (`match-detail-shell.test.tsx`) confirms real keyboard
focus/activation on the shell's own tab controls (item 11.A) — real keyboard operability for tab
selection specifically is `PASS`. None of this establishes the full required matrix for the
*complete* Match Details composition: desktop, mobile, narrow-viewport, dark/light theme,
complete focus-order across the whole page (not just one control), and disabled-control
communication are not independently re-verified by this PR. A full desktop/mobile/narrow/dark/
light re-capture was not re-run (no visual change is made) — the existing accepted B06 captures
remain the reference for presentation fidelity, but they are not accessibility verification
(screenshots prove appearance, not focus order, ARIA semantics, or keyboard reachability).
**Overall: `PARTIAL`** — the tested subset above is `PASS`; the remaining dimensions are not
independently verified by this PR and are not claimed.

**14. Actual authenticated browser-verification status: NOT PERFORMED, and not available as a
local substitute.** No e2e spec exists for League Match Details or the B06 UI Lab candidates
specifically — `e2e/` has no `match-detail`, `matches/[matchId]`, or `ui-lab-gate-b` spec, unlike
Gates C/D/E, which each got a dedicated e2e file during their own Gate G verification. This is not
merely "not yet run locally": `docs/adr/0069-browser-acceptance-testing-layer2.md` establishes,
by deliberate design, that Layer 2 (Playwright authenticated-session testing) targets the hosted
Test slot (`test.matchboard.football`) directly rather than a locally-started server — the real
Auth.js Credentials-callback session `e2e/auth.setup.ts` drives sets `__Secure-`/`__Host-`-prefixed
cookies that require HTTPS, which a local `next dev` server does not serve. An authenticated
production-route check for this specific PR would require a deployed Vercel Test-slot preview for
its branch (via the `acceptance` PR label or `/visual-review deploy`, per
`docs/development/coding-agent-working-session.md`), which does not exist until that is
deliberately requested; it was not requested in this remediation round, consistent with the
brief's own instruction not to create a new authentication bypass or modify production matches to
force this verification. This PR therefore distinguishes, per the task's own requirement: (1)
domain/view-model tests — PASS; (2) new route-level integration tests against a real database
(item 5, scope as corrected there) — PASS; (3) component-level interaction tests (items 7/8/11,
new shell coverage) — PASS; (4) actual authenticated production-route browser verification —
**UNVERIFIED, not claimed**. The unauthenticated UI Lab mount used by Gates C/D/E's own e2e specs
is explicitly not counted as authenticated verification, consistent with AU-E1's own item 13.

**15. Defects found and fixed / disclosed:** no real `AU-B3a`-owned production defect was found.
Everything checked (lifecycle mapping, surface-state mapping, tab fallback, real tab-control
activation, workspace-link destinations, primary-action gating, identity stability, result-truth
separation, reversed-event handling, navigation hrefs, mutation isolation) matched the approved
B06 League contract on direct inspection, real-database verification, and real-control
interaction. The gaps closed by this PR are **test-coverage and verification-fidelity** gaps, not
behavioral defects: `page.tsx` had zero integration-level test coverage (item 5), and
`match-detail-shell.tsx` had zero direct component-test coverage, including zero real-interaction
or rendered-link-destination coverage (items 7/8/11) before this PR's original and remediation
rounds. Pre-existing, disclosed-not-fixed limitations carried forward unchanged: the
`minuteLabel` period-offset simplification (item 9) and ARR-0035's repository-wide remediation
(item 11, though this specific surface appears clean). Issue #894 (League planning-integrity
failure) and ARR-0035's broader scope are explicitly **not** absorbed into this unit — they are
owned elsewhere. The remediation round itself found no new defect either — its three findings
(see "Remediation round" above) were about verification fidelity and conformance-reporting
accuracy, not incorrect production behavior.

**16. Tests and validation results:** see the PR description for exact command output. Files:
`src/app/(app)/o/[orgSlug]/matches/[matchId]/__tests__/match-detail-page-identity.test.ts` (5
tests — real-database route-level identity/lifecycle/not-found/organisation-scoped-retrieval
coverage, wording corrected per item 5) and
`src/components/matches/match-detail/__tests__/match-detail-shell.test.tsx` (now 11 tests — the
original 7 covering tab fallback, primary-action gating, and the cancelled banner, plus 4 new
ones from this remediation round: real click-driven BEFORE/AFTER tab activation, real
keyboard-driven tab activation, the Live Reporting link's exact `href`, and the breadcrumb's exact
`href`). `src/components/matches/match-detail/__tests__/after-match-overview.test.tsx` gained one
new test verifying the real, unmocked Post-Match Report link `href`. No existing test was
weakened or deleted.

**17. Visual Authority decision:** no shared visual component, UI Lab candidate, or
`candidate_manifest.json`/`capture-attestation.json` is touched by this PR — only new tests and this
documentation change. Per ADR-0159, this is expected to classify as the gate's own
`NOT_APPLICABLE`/non-triggering outcome, but that classification is read from the actual Visual
Authority workflow run on the PR's HEAD commit, not assumed — see the PR description for the real
recorded result. This record does not self-approve and does not post `/visual-approve`/`/visual-reject`.

**18. Final adoption-unit verdict (remediation round, Finding 2 — corrected):**

| Dimension | Verdict |
|---|---|
| Lifecycle → surface-state mapping (`deriveMatchDetailSurfaceState()`) | `PASS` |
| Canonical match identity stability (BEFORE → AFTER, same match) | `PASS` |
| Organisation-scoped database retrieval (mocked actor context — item 5) | `PASS` |
| Real authentication/membership-resolution boundary | not exercised by this PR; separately covered by `actor-context.test.ts` |
| B06-LEAGUE-BEFORE composition and primary-action gating | `PASS` for verified behavior |
| B06-LEAGUE-AFTER composition, result truth, event-coverage separation | `PASS` for verified behavior |
| Tab selection and fallback (real interaction, item 11.A) | `PASS` |
| Workspace link destinations — Live Reporting, Post-Match Report (item 11.B) | `PASS` |
| Browser Back / context restoration (item 11.C) | `UNVERIFIED` — not browser-tested |
| Breadcrumb preservation of selected League season/round (item 11.C) | not supported by the existing breadcrumb; documented, not a defect |
| B06 approved visual reference | `OWNER_APPROVED` |
| Production responsive/accessibility verification (item 13) | `PARTIAL` — tested subset is `PASS`; full matrix not independently verified |
| Authenticated production-route browser verification (item 14) | `UNVERIFIED` — no deployed Test-slot preview existed for this PR's branch |
| **Overall domain and component conformance** | **`PASS`** for adequately verified guarantees |
| **Overall AU-B3a verdict** | **`PARTIAL`** |

The `PARTIAL` overall verdict does not mean the League Match Details implementation is
defective — no `AU-B3a`-owned defect was found in either the original implementation or this
remediation round (item 15). It means the verification record is incomplete: browser-level
context-restoration, the full responsive/accessibility matrix, and authenticated production-route
behavior remain unverified or partially verified, while lifecycle, identity, data-retrieval, tab
interaction, and workspace-link-destination guarantees are verified and `PASS`. Verified results
are not lowered merely because browser verification is outstanding, and unverified presentation
behavior is not upgraded merely because the database-backed tests succeeded.

## `AU-E3` — Season Review evidence stories (base surface only)

**Status (2026-12-12 reconciliation, from AU-E7):** `MERGED` as [#898](https://github.com/lagebj/matchboard/pull/898) @ `42a99f48cbd2cf4f5db4a19b94bc171272d46609`, merged December 12, 2026. This line and the summary-table row previously read `IMPLEMENTED_AWAITING_REVIEW` because they were written in that same PR, before merge — this reconciliation only updates the status to reflect the merge that has since happened (mirroring the same correction already applied to `AU-A2`/`AU-D2`/`AU-D5`/`AU-B3a` above); it adds no new verification claim beyond what the PR's own record (below) already stated. Per that record's own final verdict (item 14 below), the overall AU-E3 base-surface verdict remains `PARTIAL` — merging does not upgrade it to `PASS`.

**1. Gate F classification and scope split:** `ALREADY_CONFORMANT` (base) + `NEW_CAPABILITY`
(comparator) (`PRODUCTION_ADOPTION_MATRIX.md`/`PRODUCTION_CONTRACTS.md` §`AU-E3`). This unit covers
**only the base surface**: deterministic story selection, Overview/Teams/Development presentation,
historical league-season selection, and local-tab navigation — all real, unmodified production
code. The season-over-season comparator the Gate E W3 `GATE-E-W3-E03-RICH` UI Lab candidate
demonstrates (`SeasonReviewComparatorPanel`, `compareOpportunityShares()`) has **no production
input at all** (`buildSeasonReviewViewModel()` takes no prior-season argument) and remains a
separate, explicitly undesigned `NEW_CAPABILITY` per `PRODUCTION_CONTRACTS.md`'s own four-point
design gap (which prior season, what is comparable, missing-data handling, the actual
input/output contract extension) — **not resolved or implemented by this PR**. Likewise,
`BLK-E03-01`'s `DistributionBar`/`SIMPLE_SPLIT`-visualization improvement is demonstrated only
directionally in the UI Lab; production's `SeasonReviewOverview` still renders the two-part split
as plain numbers, unchanged here. Neither of these UI Lab-only improvements is adopted into
production by this PR.

**2. Design authority status:** `OWNER_APPROVED*` (reconstructed) for both `GATE-E-W3-E03-SPARSE`
and `GATE-E-W3-E03-RICH` (`DESIGN_AUTHORITY_REGISTER.md` gate-e-w3 table) — reconstructed from PR
#857 @ `e8cf746b` (unscoped approval) because `npm run visual-authority:status` reports
`UNVERIFIABLE` for both (no `sourcePr` recorded on the candidate manifest entries, a known tooling
gap, `DR-8`). This PR does not treat that reconstruction as newly, independently re-verified
approval, does not modify `candidate_manifest.json` or `capture-attestation.json`, and does not
post `/visual-approve`/`/visual-reject`.

**3. Production ownership chain**, confirmed against the real source:

```text
/o/[orgSlug]/season/page.tsx  (auth: requirePageActorContext + setTenantOrganisationId;
  every read scoped by ...orgWhere / ctx.organisationId)
  -> resolveSeasonReviewTab() / getSeasonReviewTabs()  (src/lib/season/season-review-tabs.ts)
  -> getSeasonReviewData(organisationId, leagueSeasonId)  (src/lib/season/get-season-review-data.ts)
       - getSeasonPlayerRoundMatrix() / getSeasonFairnessWarnings() / getMovementPathSummary()
         (src/lib/selection/get-season-overview.ts)
       - getSeasonTrendRollup()  (src/lib/season/get-season-trend-rollup.ts)
       - findRecentLockedMatches() / getQualitativeEvidenceForMatches() /
         dedupeQualitativeObservationsByStatement()  (src/lib/evidence/qualitative-evidence-service.ts)
       - computeRecurringThemePhaseSummaries()  (src/lib/evidence/recurring-theme-facts.ts)
       - getDevelopmentCycleReviewAdvisorViewModel()  (src/lib/ai/presentation/development-cycle-review-advisor.ts)
  -> buildSeasonReviewViewModel(overviewInput)  (src/lib/season/season-review-view-model.ts, pure, DB-free)
  -> SeasonReviewOverview | SeasonReviewTeams | SeasonReviewDevelopment | SeasonReviewOpportunity | SeasonOverviewClient
```

The story selector (`buildSeasonReviewViewModel()`) takes only the `SeasonReviewViewModelInput`
shape — no AI-dependent field exists anywhere in that type — matching the existing
`season-review-view-model.test.ts` test that documents and locks this structural guarantee. No
second season-review domain model or story-selection algorithm was introduced anywhere in this PR.

**4. Fixed story-family order and eligibility — re-verified, not re-implemented.**
`buildSeasonReviewViewModel()`'s existing test suite (`season-review-view-model.test.ts`) already
covers every required assertion from the brief's matrix: all five families emit in fixed order
when every family has material evidence; empty families are omitted (zero-eligible, one-eligible,
two-eligible, and the overall-empty case); no ranking language in any story text; every story's
`exploreHref` preserves `leagueSeasonId` and resolves to a real local tab; the selector has zero
AI-dependent input. This PR adds no new assertions here — the gap was in the surrounding
production boundary (source-data assembly and the route), not in this already-correct, already-
tested pure function.

**5. Production source-data assembly — the real risk for an `ALREADY_CONFORMANT` unit.** Verified
`getSeasonReviewData()` end to end against a real disposable Postgres database
(`src/lib/season/__tests__/get-season-review-data.test.ts`, new, 6 tests) rather than trusting
hand-built `SeasonReviewViewModelInput` fixtures, per §9 of the Gate G AU-E3 brief:

- **Tenant scoping:** `getSeasonReviewData()` returns `null` for a league season id belonging to a
  different organisation — confirmed directly (`db.leagueSeason.findFirst({ where: { id,
  organisationId } })` is the real guard).
- **Reconciliation (happy path):** for a single, cleanly-scoped season, the Opportunity
  denominator matches the real active-player population, and the Overview's
  `supportMovementConcentration` aggregate (`distinctMovementPaths`, `totalMovements`) reconciles
  exactly with the Teams tab's own `movementPaths`/per-team `supportSent`/`supportReceived` sums —
  confirmed with real `Selection`/`MovementLedger` rows, not restated counts.
- **Trend rollup:** `getSeasonTrendRollup()` is called once, batched across every player in the
  matrix (confirmed by direct read — two `findMany` calls total, never one per player); existing
  `get-season-trend-rollup.test.ts` already covers the established/emerging grouping logic itself.
- **Active development focuses — organisation-wide scope, confirmed intentional, not a defect.**
  `activeDevelopmentThreads` is queried at `{ organisationId, status: "ACTIVE" }` with **no**
  `leagueSeasonId` filter at all. Confirmed by a real-DB test
  (`"scopes active development focuses at organisation level, not league-season level"`) and by
  direct read of `SeasonReviewDevelopment`'s own rendered copy ("X active development threads
  across the squad" — never "this season's X threads"): the UI never claims season-exclusivity for
  this count, so the organisation-wide scope is an accurately disclosed, honest distinction, not a
  defect requiring a fix.
- **AI-derived `unresolvedNextFocus` — correctly season-scoped.** Confirmed by a real-DB test with
  two league seasons for the same organisation, each with its own match and its own
  `AiAdvisorReview`/`AiAdvisorInsight` (`analysisRole: "NEXT_FOCUS"`): each season's Overview
  input only ever includes that season's own insight, because the query's `review.scopeId: { in:
  matchIds }` is built from `seasonMatches` already scoped to this league season's own
  `matchRound.leagueSeasonId`.
- **Deterministic story selection remains AI-independent:** `buildSeasonReviewViewModel()`'s own
  input type and the unchanged test suite already prove this; `getSeasonReviewData()`'s one
  AI-sourced read (`unresolvedNextFocusInsights`) feeds only `development.unresolvedNextFocus`,
  never `overviewInput` — confirmed by direct read of the function's return shape.

**6. Three real, disclosed source-data gaps found — not fixed in this PR, for two different
reasons.** Per the brief's own instruction (§9, §17): a bounded base-correctness defect gets
fixed in-unit when ownership is clear; a defect in a function shared beyond this unit's own
production ownership gets disclosed and tracked separately regardless. These are three
independently-rooted data-scoping defects in three different functions — keep them
distinguishable, not merged into one generic "Season Review scoping is wrong" finding:

- **Issue [#896](https://github.com/lagebj/matchboard/issues/896):**
  `getSeasonPlayerRoundMatrix()` (`src/lib/selection/get-season-overview.ts`) scopes its
  `totalPlayers` population by `coreTeam.organisationId` only — never by the selected league
  season's `footballGroupId`. An organisation with more than one football group (a real, supported
  shape — see `league-round-guest-participant.ts`'s own `getRoundFootballGroupId()` scoping
  precedent) gets every *other* group's active players counted into the Opportunity-distribution
  denominator. Pinned by `get-season-review-data.test.ts`'s `"[disclosed gap, not fixed in this PR
  — issue #896] includes another football group's active players..."` test: a U15 league season
  with one U15 player reports `totalPlayers: 3` once an unrelated U17 group with two players
  exists in the same organisation. **Not fixed here because this function is not an `AU-E3` owner**
  (`PRODUCTION_CONTRACTS.md` names `season-review-view-model.ts`/`season-review-overview/teams/
  development.tsx`/`season-review-tabs.ts`, not `get-season-overview.ts`) and is also read by the
  production Season matrix / `/insights/opportunity` family — fixing it here would silently change
  shared behavior with a blast radius well beyond this bounded unit.
- **Issue [#897](https://github.com/lagebj/matchboard/issues/897):** `findRecentLockedMatches()`
  (`src/lib/evidence/qualitative-evidence-service.ts`), which `getSeasonReviewData()` uses for the
  recurring-team-patterns story, is a 42-day rolling window ending at the reviewed league season's
  own `endDate` — not a `matchRound.leagueSeasonId` membership filter. A different league season's
  own locked match for the same team, if it falls inside that window, is attributed to the
  reviewed season's recurring-pattern evidence. Pinned by `get-season-review-data.test.ts`'s
  `"[disclosed gap, not fixed in this PR — issue #897] attributes a different league season's
  locked match..."` test: a reviewed season whose own match has zero qualitative evidence still
  reports a real recurring pattern, sourced entirely from a separate, earlier league season's two
  locked matches within the window. **Not fixed here for the same not-an-`AU-E3`-owner reason as
  #896** — this function is shared with `post_match_review`/`weekly_team_review`.
- **Issue [#899](https://github.com/lagebj/matchboard/issues/899):** `getSeasonReviewData()`'s own
  `teams` query — inside this very file, unlike #896/#897 — scopes by `organisationId` only, never
  by the selected league season's own `footballGroupId`. An unrelated football group's team leaks
  into `SeasonReviewData.teams`, `overviewInput.recurringTeamPatterns.teamsConsidered`, the
  per-team recurring-pattern loop, and the per-team `getDevelopmentCycleReviewAdvisorViewModel()`
  query. Pinned by `get-season-review-data.test.ts`'s `"[documented defect, issue #899 —
  characterization test, NOT desired behavior] includes teams from an unrelated football group...
  "` test: a U15 league season with no other teams at all still returns both `U15 A` and an
  unrelated `U17 A` in `data.teams`, and `teamsConsidered: 2` instead of `1`. **This one is
  different from #896/#897 in exactly one respect: the defective query genuinely is inside
  `AU-E3`'s own named data-assembly module** (`get-season-review-data.ts`), not a function owned
  or shared elsewhere — this is *not* why it stays unfixed here. It stays unfixed because the
  correct historical-team-membership/archival contract (what a since-archived team, or a team that
  joined/left a football group mid-season, should mean for a *past* league season's team
  summaries) needs to be resolved before changing this query's behavior, and because this PR's own
  bound (§1 of its brief) is explicitly verification-only, not a Season Review data-scoping
  implementation.

All three issues name the real file/line, a concrete real-database reproduction, and the exact
pinning regression test; none is a new domain algorithm or a change to canonical evidence — see
each issue for its own suggested fix and the open questions that fix needs to resolve first.

**7. E03-SPARSE and E03-RICH — base-story verdict: re-verified; one stale comment found, left
uncorrected in this PR, and the reason recorded here rather than silently fixed.**
`season-review-fixtures.ts`'s own doc comment and `SCENARIO_REGISTER.md` both already correctly
state the sparse fixture produces **exactly two** eligible stories (Opportunity distribution,
Unresolved coaching themes) — confirmed directly against the real selector and the existing
`sparse/__tests__/page.test.tsx` assertions, which already pin this exact pair. The one stale
artifact is `sparse/page.tsx`'s own module doc comment, which still says "exactly one eligible
story (Unresolved coaching themes)". A first version of this PR corrected that comment, which is a
pure documentation fix with zero visual or behavioural change — but `sparse/page.tsx` is listed in
`GATE-E-W3-E03-SPARSE`'s own `componentOwners` (`candidate_manifest.json`), so editing it at all
invalidated the scenario's fingerprint and the live `Visual Authority Gate` then required a fresh
`/visual-approve` before this PR could merge, for a change that alters nothing a screenshot could
ever show. Per this unit's own governance instruction ("if new visual owner approval is required,
stop at the review boundary" — never self-approve), that comment fix was reverted out of this PR
rather than forcing an unnecessary visual re-approval cycle onto a documentation-only correction.
The stale comment therefore remains stale on `main` after this PR merges; fixing it is a trivial,
separately-schedulable follow-up that an owner can bundle with a `/visual-approve` they are already
posting for an unrelated E03 change, rather than something this verification unit should force on
its own. E03-RICH's five-family, fixed-order rendering is unchanged and already covered by
`rich/__tests__/page.test.tsx`.

**8. Production league-season selection — verified against a real database**
(`src/app/(app)/o/[orgSlug]/season/__tests__/page.test.tsx`, new, 9 tests, real route function
plus render, same pattern as `match-detail-page-identity.test.ts`):

- No league seasons → the real "No league season yet" `EmptyState`, never a crash.
- Multiple league seasons, no `leagueSeasonId` requested → defaults to the most recent
  (`startDate: "desc"`'s first row) — confirmed via the real `<select>`'s resolved value, not just
  text presence (two seasons both render their name inside the season-switcher dropdown, so a bare
  text assertion is not sufficient disambiguation).
- An unresolvable `leagueSeasonId` → falls back to the organisation's own default season safely.
  **No URL canonicalization occurs** — `page.tsx` never calls `redirect()`; the invalid parameter
  would remain in the address bar in a real browser. This PR does not add canonicalization (not
  requested, and a behavior change beyond this bounded unit) and does not claim it occurs.
- Another organisation's `leagueSeasonId` → never resolves; falls back to the requesting
  organisation's own default instead of leaking foreign data. This is safe **by construction**:
  `leagueSeasons` itself is fetched with `where: orgWhere`, so a foreign-org id can never appear in
  the array `.find()` searches — confirmed directly, and additionally covered by
  `getSeasonReviewData()`'s own independent tenant check (item 5 above) as a second, defense-in-
  depth boundary.
- An explicit, valid historical **finalised** league season renders with its own
  `· Finalised` suffix, confirmed via the real `<select>`'s resolved value (not a substring match
  against the dropdown, which renders the identical suffixed string for every finalised option).
- Submitting the season-selection `<form>` preserves the active tab via its existing hidden `tab`
  input — confirmed directly on the rendered DOM node, not assumed from the JSX source.

**9. Local tabs and drill-down navigation.** All five local tabs
(`getSeasonReviewTabs()`: Overview, Teams, Players, Development, Opportunity) remain real,
unmodified production tabs — this PR does not remove Players or Opportunity merely because the
Gate E W3 UI Lab candidates only mount Overview/Teams/Development (`WAVE_SCOPE.md`'s own explicit
disclosure). The Teams tab renders real team/movement data for a real league season, confirmed by
the new page test (`"renders the Teams tab with real team data for the selected league season"` —
named precisely for what it establishes; it does not, and was not renamed to claim to, prove
cross-season or cross-football-group isolation, which is issue #899's own, separately-scoped
negative finding — see item 6 above). A real Overview story's `exploreHref` is confirmed end-to-end on the **actual
rendered link**, not the selector's own already-tested string builder: for a fixture with both the
Opportunity-distribution and Unresolved-coaching-themes stories eligible, the development story's
real `<a>` element resolves to `?leagueSeasonId=<real-id>&tab=development`. Direct-URL tab
selection (`?tab=development`) was exercised directly via the real `resolveSeasonReviewTab()` and
the rendered Development-tab content. **Browser Back / full cross-route (Today, League → Season
Review) continuity was not exercised** — no e2e spec exists for Season Review (see item 11) — and
is recorded as `UNVERIFIED`, not assumed, matching `AU-B3a`/`AU-E1`'s own precedent for this exact
gap.

**10. Empty and incomplete states — distinct, honest, verified.** Three real, distinct states
confirmed against the real route and the real `SeasonReviewOverview` component: (1) "No league
season yet" when the organisation has none at all; (2) "No evidence-backed stories yet" when a
real league season exists but has zero materially eligible stories (confirmed to NOT render "No
league season yet" in the same case — the two states are never conflated); (3) sparse evidence
renders only the eligible families, never a placeholder card for an omitted one (already covered
by the existing `season-review-overview.test.tsx`/`sparse/__tests__/page.test.tsx` suites, unmodified
here). Missing-vs-zero distinctions for each individual source (opportunity, movement, trend,
recurring pattern, development focus) were examined in item 5/6 above; no new domain state was
invented to represent any of them.

**11. Responsive, accessibility, and authenticated browser verification: not performed by this
PR, and not available as a local substitute — same reasoning as `AU-B3a`/`AU-E1`.** `e2e/` has no
Season Review spec (`ui-lab-gate-e.spec.ts` covers only the Gate E W3 UI Lab mounts, which are
explicitly unauthenticated and not counted as authenticated production verification, per
`AU-E1`/`AU-B3a`'s own precedent). `docs/adr/0069-browser-acceptance-testing-layer2.md`
establishes that Layer 2 (Playwright authenticated-session testing) targets the hosted Test slot
directly, which requires a deployed preview for this PR's branch — not requested in this round.
This PR therefore distinguishes: (1) pure selector/unit tests — `PASS` (pre-existing, unmodified);
(2) new real-database route/data-assembly integration tests (items 5, 8 above) — `PASS`; (3)
component-level rendering tests (pre-existing `season-review-overview.test.tsx`/
`season-review-development.test.tsx`, unmodified) — `PASS`; (4) desktop/mobile/narrow viewport,
dark/light theme, keyboard operability, and full accessibility-semantics verification of the
*complete* Season Review composition — not independently re-verified by this PR, `PARTIAL`
(scoped to what the existing Touchline component suite already establishes, same honesty
distinction `AU-B3a` item 13 draws); (5) actual authenticated production-route browser
verification — `UNVERIFIED`, not claimed.

**12. Story-to-detail cross-surface reconciliation — partially verified, Opportunity explicitly
unverified.** Movement/recurring-pattern/development-focus reconciliation between the Overview and
the Teams/Development tabs is verified directly (item 5), because both read from the exact same
`getSeasonReviewData()` call within one request. The Opportunity tab
(`SeasonReviewOpportunity`/`OpportunityMatrixClient` and its sibling self-fetching client
components, per `WAVE_SCOPE.md`'s own disclosed scope boundary) is a separate, self-fetching client
surface that this PR does not independently verify uses the exact same eligible population as the
Overview's Opportunity-distribution story — consistent with the brief's own instruction not to
assume this and not to build an alternate Opportunity implementation to prove it. Recorded here as
`UNVERIFIED` for that one specific cross-surface claim, not silently assumed `PASS`.

**13. Visual Authority governance.** This PR changes only tests and documentation — no shared
Touchline/match-detail component, UI Lab candidate file, `candidate_manifest.json`, or
`capture-attestation.json` is touched. (An earlier version of this PR did touch
`sparse/page.tsx`, for the same stale-comment fix item 7 discusses — that change was reverted
specifically because it triggered the live `Visual Authority Gate`, which requires a fresh
`/visual-approve` for any edit to a file listed in a scenario's `componentOwners`, however
visually inert the edit. The gate's own CI run on this PR's actual HEAD confirmed this: it failed
while `sparse/page.tsx` was still modified, then passed once that revert landed — see the PR's
check history for both results.) Per ADR-0159, a PR touching only tests/documentation is expected
to classify as the gate's own non-triggering outcome; see the PR description for the actual
recorded result on the current HEAD. This record does not self-approve and does not post
`/visual-approve`/`/visual-reject`.

**14. Final adoption-unit verdict:**

| Dimension | Verdict |
|---|---|
| Story selection (`buildSeasonReviewViewModel()`) — determinism, order, eligibility | `PASS` (pre-existing, re-verified) |
| Deterministic evidence is AI-independent | `PASS` |
| Source-data correctness — tenant scoping, reconciliation, AI-insight season scoping | `PASS` |
| Source-data correctness — Opportunity denominator football-group scoping | `FAIL`, disclosed, not fixed — issue #896 |
| Source-data correctness — recurring-pattern season-boundary attribution | `FAIL`, disclosed, not fixed — issue #897 |
| Football-group team-population correctness (`getSeasonReviewData()`'s own `teams` query) | `FAIL`, disclosed, not fixed — issue #899 |
| Active-development-focus organisation-wide scope | accurately disclosed, not a defect |
| Production presentation (Overview/Teams/Development) | `PASS` |
| Historical league-season selection, invalid/cross-org fallback safety | `PASS` |
| Local tab navigation and drill-down (`exploreHref`) | `PASS` |
| Cross-surface reconciliation with the Opportunity tab | `UNVERIFIED` |
| Empty/incomplete-state honesty | `PASS` |
| Responsive / full accessibility matrix (complete composition) | `PARTIAL` |
| Authenticated production-route browser verification | `UNVERIFIED` — no deployed Test-slot preview existed for this PR's branch |
| Season-over-season comparator capability | out of scope — undesigned `NEW_CAPABILITY`, not implemented |
| BLK-E03-01 distribution-visual adoption | out of scope — UI Lab-only, not adopted |
| **Overall AU-E3 base-surface verdict** | **`PARTIAL`** |

The `PARTIAL` verdict reflects three real, disclosed, not-fixed-in-this-PR source-data gaps
(issues #896/#897/#899) plus the standard browser-verification and cross-surface-reconciliation
gaps already established as acceptable disclosure by `AU-B3a`/`AU-E1`'s own precedent — it does
not mean the story selector or the production presentation is defective. Source-data correctness
specifically is **not** upgraded to a blanket `PASS`: three independent scoping defects were found
across three different functions, one of which (#899) is inside this unit's own named
data-assembly module rather than a function owned elsewhere. The **complete** E03 scenario (base +
comparator) remains `PARTIAL` for an additional, independent reason beyond this unit's own base
verdict: the approved directional comparator is real UI Lab design work with no production
implementation at all, and this PR does not change that.

## `AU-E7` — Team Season Patterns conformance (base surface only)

**Status:** `MERGED` — PR [#901](https://github.com/lagebj/matchboard/pull/901), merged
2026-12-12 as `05b94d0ebaf248617b456a0ef7743d833b359ebd` (reconciled 2026-12-13 by the G2
`MatchTacticsPanel` seam PR; overall verdict unchanged: `PARTIAL`). A review-remediation round
(same PR, same HEAD lineage) found and fixed a second navigation defect beyond the original round's
two (item 7 below) — this record reflects both rounds; nothing from the original round was
retracted. This was the eleventh and final Slice G1 adoption unit; with it merged, Slice G1 (all 11
units) is complete **within its own scope**, retaining every deferred capability (the per-window
breakdown here, the AU-E3 comparator, AU-B4's historical-pattern half) and every open correctness
issue (#842, #849 resolved, #859, #860, #862, #865, #890, #894, #896, #897, #899, and this unit's
own #900). Gate G as a whole is **not** complete — Slices G2–G13 remain.

**1. Gate F classification and scope split:** `ALREADY_CONFORMANT` (base) + `NEW_CAPABILITY`
(per-window breakdown) (`PRODUCTION_ADOPTION_MATRIX.md`/`PRODUCTION_CONTRACTS.md` §`AU-E7`). This
unit covers **only the base surface**: deterministic Team Season Profile derivation (match-rhythm,
tactical-theme, player-contribution, combination families), confidence/trajectory classification,
Team Detail's compact summary and deep Patterns tab, season selection, and the two honest empty
states. The per-window observation-count breakdown the `GATE-E-W3-E07-TWO-WINDOWS` UI Lab candidate
demonstrates (`SeasonalWindowBreakdown`, `SeasonWindowBounds`) has **no production contract field
at all** — `TeamSeasonPattern` (ADR-0156, `src/lib/team-season-profile/contracts.ts`) stores only
`sample.matches`/`sample.recentMatches` (SUPPORTING counts) and an overall
`firstObservedAt`/`lastObservedAt` span, never a per-window start/end date or an eligible-match
total — and remains a separate, explicitly undesigned `NEW_CAPABILITY` per `PRODUCTION_CONTRACTS
.md`'s own three-point design gap (window definition, breakdown shape, insufficient-data behavior)
— **not resolved or implemented by this PR** (`BLK-E07-01`/`BLK-E07-02`).

**2. Design authority status:** `OWNER_APPROVED*` (reconstructed) for both
`GATE-E-W3-E07-TWO-WINDOWS` and `GATE-E-W3-E07-INSUFFICIENT` (`DESIGN_AUTHORITY_REGISTER.md`
gate-e-w3 table) — reconstructed from PR #857 @ `e8cf746b` (unscoped approval) because
`npm run visual-authority:status` reports `UNVERIFIABLE` for both (no `sourcePr` recorded on the
candidate manifest entries, the same known `DR-8` tooling gap `AU-E3` disclosed). This PR does not
treat that reconstruction as newly, independently re-verified approval, does not modify
`candidate_manifest.json` or `capture-attestation.json`, and does not post
`/visual-approve`/`/visual-reject`.

**3. Production surface correction — Team Detail, not a Season Review tab.** Gate F's
`PRODUCTION_ADOPTION_MATRIX.md` names the target as "Season Review Team Patterns tab," but the
real, shipped `TeamPatternsTab` has never been mounted on the Season Review route
(`/o/[orgSlug]/season`). Confirmed directly:

```text
Production route:          /o/[orgSlug]/teams/[teamId]?periodId=<leagueSeasonId>&tab=patterns
Ownership:                  src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx
                               -> TeamDetail (src/components/team/team-detail.tsx)
                                    -> TeamSeasonPatternSummary (compact, header area)
                                    -> TeamPatternsTab (deep tab, activeTab === "patterns")

Season Review route:       /o/[orgSlug]/season/page.tsx
                               -> SeasonReviewOverview / SeasonReviewTeams / SeasonReviewDevelopment /
                                  SeasonReviewOpportunity (its own, separate stories/compositions)
```

`src/app/(app)/o/[orgSlug]/season/season-review-teams.tsx` and `season-review-development.tsx`
render `computeRecurringThemePhaseSummaries()` output (a distinct, qualitative-WORKING/PROBLEM
deterministic owner, `src/lib/evidence/recurring-theme-facts.ts`) and
`getDevelopmentCycleReviewAdvisorViewModel()` — neither imports `TeamPatternsTab`,
`TeamSeasonPatternSummary`, or any `team-season-profile/*` module. `WAVE_SCOPE.md`'s own "What this
wave does not prove" section already discloses this precisely: "It does not change or verify
production `/season`... or `TeamPatternsTab`'s production page
(`/o/{orgSlug}/teams/{teamId}`)" — the Gate E W3 UI Lab candidates reuse the real
`TeamPatternsTab`/`presentPattern()` inside a directional Season Review *presentation*, which does
not mean a Season Review Team Patterns tab exists in production. This record does not build one;
it verifies the real Team Detail Patterns tab the production code actually ships, and names the
mismatch explicitly rather than silently treating the Gate F wording as accurate.

**4. Production ownership chain**, confirmed against the real source:

```text
Authenticated Team Detail route (requirePageActorContext + setTenantOrganisationId;
  every read scoped by ...orgWhere / ctx.organisationId)
  -> resolve selectedLeagueSeason from the tenant-scoped `leagueSeasons` array (fixed in this PR
     -- see item 6)
  -> getTeamSeasonProfile({ organisationId, teamId, leagueSeasonId, orgFilter })
       (src/lib/team-season-profile/service.ts)
       -> loadTeamSeasonProfileSources()  (src/lib/team-season-profile/load-profile-sources.ts;
            the only I/O in this feature -- every family builder downstream is pure)
            - eligible completed League matches: Match.status "SCHEDULED" (never CANCELLED) AND a
              PostMatchReport in REPORTED/LOCKED -- the same combined-lifecycle interpretation
              `match-phase-pattern-evidence.ts`/`opponent-replay.ts`/`get-player-match-history.ts`
              etc. already use repository-wide (confirmed by direct grep, not assumed)
            - recent window: latest 4 eligible completed matches in this exact season, never
              crossing into another season (drawn only from `eligibleMatches`, already
              season-scoped by `matchRound: { leagueSeasonId }`)
       -> buildTeamSeasonProfile()  (src/lib/team-season-profile/build-profile.ts)
            - buildMatchRhythmPatterns() / buildTacticalThemePatterns() / 
              buildPlayerContributionPatterns() / buildCombinationPatterns()
            - rankPatterns() / selectTopPatternKeys() (deterministic, family-diversity-aware)
       -> versioned, Zod-validated TeamSeasonProfileV1, fingerprinted and cached
          (`TeamSeasonProfile` Prisma model, one row per team/season)
  -> presentPattern() / trajectoryLabel() / confidenceLabel()  (presentation.ts, pure, DB-free)
  -> TeamDetail
       -> TeamSeasonPatternSummary (compact, max 3, family-diversity-aware)
       -> TeamPatternsTab (deep: strongest max 5, then one section per family)
```

Verified directly against the real files listed in the brief's §5 — no second pattern engine, no
presentation-component-side re-derivation of evidence. `presentPattern()`/`TeamPatternsTab` are
genuinely pure and DB-free; `TeamDetail`'s own `page.tsx` does every query and ranking call, then
hands already-ranked, already-presented `PatternViewModel[]` down as props.

**5. Match and league-season identity/eligibility — verified end to end against a real database**
(new: `src/app/(app)/o/[orgSlug]/teams/[teamId]/__tests__/page.test.tsx`, 15 tests, real Prisma-
backed route-function-plus-render, same pattern as `match-detail-page-identity.test.ts`/the AU-E3
Season Review `page.test.tsx`):

- The organisation owns the team (`db.team.findFirst` with `...orgWhere`) and the league season
  (`leagueSeasons` is fetched with `...orgWhere`, so a foreign id can never appear in the array a
  valid selection is resolved from).
- Default selection with no `periodId`: the most recent league season by `startDate: "desc"` —
  confirmed via the real `<select>`'s resolved value, not text presence alone (two seasons both
  render their name in the dropdown).
- An explicit, valid historical `periodId` selects that exact season.
- No league season at all: no season selector renders at all (`data.selectedPeriodId` is `null`),
  and the Patterns tab still renders its own honest zero-completed-matches state rather than
  crashing on a null season.
- `loadTeamSeasonProfileSources()`'s own tenant check (`db.leagueSeason.findFirst` with
  `...orgFilter.filter`) already returns `null` safely for an unresolvable or cross-organisation
  `leagueSeasonId` — re-confirmed directly, matching `service.test.ts`'s existing G.6-G.8 coverage.

**6. Real defect found and fixed — invalid/cross-organisation `periodId` crashed the route.**
Before this PR, `page.tsx` computed `selectedLeagueSeasonId = periodId ?? leagueSeasons[0]?.id ??
null` — passing an unverified, possibly-foreign `periodId` straight through — then called
`getTeamsResultsOverview(selectedLeagueSeasonId, ...)` for the header "Record" tile.
`getTeamsResultsOverview()` **throws** (`Error("League season not found: ...")`) for an id that
doesn't resolve under the tenant; this was never caught, so the whole route returned a 500 instead
of falling back safely. Reproduced directly (a probe test against the real route, pre-fix, failed
with exactly that uncaught error) before any fix was written. **Fixed** by resolving from the
already tenant-scoped `leagueSeasons` array first, matching Season Review's own established
fallback exactly (`(periodId ? leagueSeasons.find((s) => s.id === periodId) : undefined) ??
leagueSeasons[0] ?? null`) — no URL canonicalization occurs, same disclosed behavior Season
Review's own AU-E3 record established for the identical pattern. Regression-covered by the "falls
back to the organisation's own default season for an unresolvable periodId" and "never resolves
another organisation's league season id" tests in the new `page.test.tsx`. This is a Category A
(AU-E7 base correctness) fix: small, self-contained, directly in the route this unit verifies, no
shared-ownership blast radius.

**7. Two real defects found and fixed in the Team Detail season-change path.**

- **7a. The legacy redirect shim dropped its own query string.** `TeamPeriodSelector`'s basePath
  for Team Detail resolved through the legacy org-resolution shim
  `src/app/(app)/teams/[teamId]/page.tsx` (`redirectToOrgSlug(`/teams/${teamId}`)`, no
  `searchParams` even accepted). Before this PR, that shim dropped the entire query string, so a
  navigation that reached it lost both `periodId` and `tab=patterns`. **Fixed** by forwarding the
  query string via `redirectToOrgSlugWithSearchParams`/`pageSearchParamsToUrlSearchParams`, the
  exact same pattern already used by all 15 `/insights/*` redirect shims — this route was simply
  never migrated to it. Regression-covered by `src/app/(app)/teams/[teamId]/__tests__/page.test.ts`
  (2 tests, mocks `next/navigation`'s `redirect` and `resolve-org-slug` to assert the exact
  forwarded redirect target). This fix is retained — the legacy route still has a real purpose for
  old deep links and any caller that still reaches it.
- **7b. Review-remediation round (same PR): ordinary season selection still used that
  organisation-unscoped path at all, independent of 7a's fix.** `team-detail.tsx` passed
  `basePath={`/teams/${data.teamId}`}` to `TeamPeriodSelector` even though `TeamDetail` already
  has `useOrgUrl()` available and uses it everywhere else on the page. `resolveOrgSlugForLayout()`
  (the legacy shim's own organisation resolver, `src/lib/auth/resolve-org-slug.ts`) returns `null`
  — and then `redirect("/organisations")` — whenever the authenticated user has more than one
  eligible organisation membership. A coach with more than one organisation who changed the League
  season dropdown on Team Detail was redirected to `/organisations`, losing the Team Detail
  context entirely — 7a's query-string fix does not help here, because the destination the query
  string would have been forwarded *to* was never reachable in the first place for that coach.
  **Fixed** by supplying the already-known organisation-scoped path instead:
  `basePath={orgUrl(`/teams/${data.teamId}`)}` (i.e. `/o/<orgSlug>/teams/<teamId>`) — ordinary
  season selection now navigates directly to the organisation-scoped route and never reaches the
  legacy shim or `resolveOrgSlugForLayout()` at all, so it never depends on the coach having
  exactly one eligible organisation membership. `TeamPeriodSelector` itself and
  `resolve-org-slug.ts` were not modified — this is purely which `basePath` `TeamDetail` supplies.
  Regression-covered by rewriting the existing "season selector preserves other query params"
  test in `page.test.tsx` to assert the real rendered selector's navigation destination is
  `/o/<orgSlug>/teams/<teamId>?periodId=<new>&tab=patterns` (never the bare `/teams/<teamId>`),
  plus explicit invariant assertions (organisation/team identity preserved, old `periodId`
  removed, `tab=patterns` preserved, destination never starts with the bare route). This is a
  navigation-contract test against the real `TeamDetail`/`useOrgUrl()`/`TeamPeriodSelector` wiring
  — it does not exercise `mockAuthContext()`'s own membership-resolution chain, so it does not
  claim to be a full authentication/multi-membership integration test; it establishes the
  narrower, sufficient property that the destination URL carries the organisation identity
  explicitly, so reaching it never depends on `resolveOrgSlugForLayout()` resolving anything.

Both are Category A fixes: both are in Team Detail's own navigation path, directly named in this
unit's own §16 acceptance criteria ("Changing the selected season updates `periodId`"; "An
existing `tab` parameter is preserved"), and neither touches the Team Season Profile domain layer,
`TeamPeriodSelector`'s own implementation, or organisation/membership resolution rules.

**8. An identical pair of defects disclosed but not fixed here — issue
[#900](https://github.com/lagebj/matchboard/issues/900).** The Teams-overview page
(`/o/[orgSlug]/teams`) uses the same `TeamPeriodSelector` with its own default `basePath="/teams"`,
which resolves through the sibling shim `src/app/(app)/teams/page.tsx` — the same
query-string-dropping defect (7a's equivalent), *and* the same organisation-unscoped-navigation
defect (7b's equivalent, since Teams overview also already runs inside an explicit organisation
context it isn't passing through to the selector). Neither is fixed here. **Not fixed here**
because the Teams-overview surface (its compact per-team pattern chips, ADR-0156 Slice 4) is a
different adoption unit, not named in `AU-E7`'s own owners
(`team-season-profile/{contracts,presentation,qualitative-patterns,trajectory}.ts`,
`team-patterns-tab.tsx`) — fixing it here would be a real, if small, scope expansion beyond this
bounded unit. Issue #900 was extended (comment, 2026-12-12) with the second defect, cross-
referencing this PR as the location where the equivalent Team Detail pair was fixed, and with
acceptance criteria covering both the organisation-scoped destination and the legacy
query-string-forwarding behavior.

**9. Confidence — verified against the canonical classifier via real match/report/qualitative-
evidence rows, not hand-built fixtures.** `classifyThemeConfidence()`
(`src/lib/team-season-profile/qualitative-patterns.ts`): 0-1 distinct supporting matches
`INSUFFICIENT`, 2-3 `EMERGING`, 4+ `ESTABLISHED` — unchanged, pre-existing, and already covered by
`qualitative-patterns.test.ts`'s own pure-function tests. This PR's own real-database tests prove
the *production boundary* reaches that classifier correctly end to end rather than assuming it:
multiple theme observations recorded against the same match still count as one distinct match
(seeded 1 observation per match in the new tests, matching the classifier's own distinct-`matchId`
counting the pure tests already establish); a genuinely sparse real sample (2 real completed
matches, 0 real qualitative-evidence rows) never reaches `ESTABLISHED`/`EMERGING` at the Patterns
tab at all — it renders the honest insufficient-pattern empty state instead (item 12).

**10. Trajectory — verified end to end via the real `GATE-E-W3-E07-TWO-WINDOWS` numbers,
reproduced against a real database rather than trusted from the UI Lab fixture.**
`classifyRateTrajectory()`/`classifyThemeTrajectory()`
(`src/lib/team-season-profile/trajectory.ts`, `rate-comparison.ts`) are unchanged, pre-existing,
and already covered by `trajectory.test.ts`. This PR seeded 10 real completed League matches (6
earlier, 4 recent — the loader's own real "latest 4 eligible completed matches" rule, not an
assumption) with real `QualitativeEvidenceObservation` rows reproducing the Gate E W3 fixture's own
exact split (pressing/WORKING: 2 of 6 earlier, 4 of 4 recent; defensive transition/PROBLEM: 6 of 6
earlier, 2 of 4 recent) and ran them through the real, unmodified production route end to end. The
real Team Detail Patterns tab rendered: both patterns as `Established pattern` (never `Emerging
pattern`), pressing as `Stronger recently`, defensive transition as `Less evident recently` — the
same classification the Gate E W3 fixture's own independent re-derivation
(`seasonal-themes-fixtures.test.ts`) established, now proven through the real production boundary
rather than only through the fixture's own direct call to `buildTacticalThemePatterns()`. Switching
to a second league season with its own, disjoint evidence (4 real matches, real pressing
observations) proved the two seasons' patterns never blend: the second season showed its own real
result (an honest insufficient-pattern state for a different, sparser season), with no trace of the
first season's `Pressing` pattern.

**11. E07-TWO-WINDOWS base verdict:** `PASS` for every base-surface assertion the brief's §11
names — real confidence/trajectory, correct titles, `presentPattern()`-sourced evidence sentences,
correct sample coverage, the working/problem distinction preserved, no causal language. The
production surface correctly does **not** render the per-window breakdown
(`SeasonalWindowBreakdown`/"N of M eligible matches") — confirmed absent, not merely unchecked —
matching the brief's own instruction not to claim that capability is shipped.

**12. E07-INSUFFICIENT base verdict: `PASS`, including the two-empty-states distinction.** A real
database reproduction (2 real completed matches, 0 qualitative-evidence rows) renders the real
`TeamPatternsTab` branch for "completed matches exist, no surfaceable pattern" — "Season patterns
will appear as completed-match evidence builds." with the real completed-match count ("2 completed
matches so far this season") — never `Established pattern`, `Emerging pattern`, a fabricated
trajectory, or a fabricated percentage. **Separately verified and distinguished**: a team with
**zero** completed matches at all renders the other real branch, "No completed matches in this
season" — confirmed these never collapse into one generic empty state (two dedicated tests,
`completedMatches === 0` vs `completedMatches > 0 && !hasAnyPattern`), matching the brief's own
explicit instruction not to infer insufficiency solely from `completedMatches < 4`.

**13. Cache and source-fingerprint behavior.** Not independently re-verified here beyond what
`service.test.ts`'s existing G.1-G.9 coverage already establishes (builds-and-persists,
cached-unchanged, rebuilds-on-change, fails-safe-on-invalid-JSON, tenant rejection) — no
AU-E7-specific integration gap was found in the cache mechanism itself; this record's own new tests
exercise the full route including the cache (every render is a real `getTeamSeasonProfile()` call)
without needing to duplicate the service-level unit tests.

**14. Compact summary and deep Patterns tab — consistent, real-data-backed.** Both read the exact
same `rankedPatterns`/`presentPattern()` output `page.tsx` computes once; neither re-ranks or
re-derives pattern copy independently (confirmed by direct read, matching ADR-0156 §07 §4/§8's own
requirement). The compact summary's "View patterns →" link resolves to the exact real
`?periodId=<id>&tab=patterns` URL (asserted on the actual rendered `href`, not the string-builder
in isolation) and is correctly omitted entirely when no pattern is surfaceable (confirmed with a
real sparse fixture, not assumed from the component's own conditional alone). The existing,
previously-disclosed repeated-card behavior (a pattern can render in both "Strongest patterns" and
its own family section) is unchanged and not treated as a new defect, per the brief's own §14
instruction.

**15. Assistant Coach excerpt — separate from deterministic patterns, verified against a real weekly
review row.** A real `AiAdvisorReview`(`WEEKLY_TEAM_REVIEW`, `SUCCEEDED`) plus a real
`AiAdvisorInsight` (`RECURRING_PATTERN`) renders the "Assistant Coach · Latest weekly review" card,
separately labelled, alongside the deterministic patterns — confirmed the deterministic Pressing
pattern still renders identically whether or not this card is present, and the review link
preserves the real organisation/team identity (`/o/<orgSlug>/teams/<teamId>/review`). With no
succeeded weekly review at all, the card is simply absent — no "AI unavailable" placeholder, no
negative deterministic conclusion implied, matching ADR-0156 §06 §7/§8. Opening the Patterns tab
makes zero AI provider calls in either case — confirmed by construction: `getTeamSeasonProfile()`/
`buildTeamSeasonProfile()`/`presentPattern()` have no AI SDK import anywhere in their call chain,
and the weekly-excerpt read is a plain `db.aiAdvisorInsight.findMany()` against already-persisted
rows, never a new generation request.

**16. Season selection and navigation — verified, including both fixed defects above.**
`TeamPeriodSelector`'s `onChange` handler (real `fireEvent.change` on the rendered `<select>`, not
an assumed call) produces exactly `router.push("/o/<orgSlug>/teams/<teamId>?periodId=<newId>&tab=
patterns")` — the organisation-scoped destination directly, after item 7b's fix — preserving the
existing `tab` parameter via `TeamPeriodSelector`'s existing `URLSearchParams` merge, and never
using the bare `/teams/<teamId>` route at all for this, the normal in-app path. The legacy route
remains reachable for old deep links and still correctly forwards its query string after item 7a's
fix, independently regression-tested. Direct URL `?tab=patterns` selects the Patterns tab
on initial load (`initialTab` correctly seeds `TeamDetail`'s local `activeTab` state) — confirmed
by asserting the Patterns tab's own content renders without any click, not merely that a tab button
exists. Per the brief's own "important implementation detail": `TeamDetail` uses local `useState`
for `activeTab` — a plain client-side tab click (e.g. Squad → Patterns) does **not** update the
URL; only the initial server-rendered value and the season-selector's own navigation do. This
record does not treat that as a defect — it is the same established pattern every other Team
Detail tab already uses, not something AU-E7 introduced or is asked to change.

**17. Cross-surface navigation — real links, no invented destination.** The real Team Detail →
Teams overview link ("All teams"), Team Detail → Group link, and Team Detail ↔ previous/next team
links are unchanged and real. No Season Review → Team Patterns link exists anywhere in the
production navigation, and this record does not invent one — consistent with item 3's own
ownership correction. Browser Back / full cross-route (Today, League → Team Detail) continuity was
not exercised — no e2e spec exists for Team Detail (confirmed by inspection, `e2e/` has none) —
recorded as `UNVERIFIED`, matching `AU-B3a`/`AU-E1`/`AU-E3`'s own precedent for this exact gap.

**18. Responsive, accessibility, and authenticated browser verification: not performed by this PR,
and not available as a local substitute — same reasoning as `AU-E3`/`AU-B3a`/`AU-E1`.** No deployed
Test-slot preview exists for this PR's branch. This record distinguishes: (1) pure
classifier/builder/presentation unit tests — `PASS` (pre-existing, unmodified); (2) the new
real-database route-integration tests (items 5, 6, 7, 9-16 above) — `PASS`; (3) pre-existing
component-level rendering tests (`team-patterns-tab.test.tsx`, `team-season-pattern-summary
.test.tsx`), unmodified — `PASS`; (4) desktop/mobile/narrow viewport, dark/light theme, keyboard
operability, and full accessibility-semantics verification of the *complete* Team Detail
composition — not independently re-verified by this PR, `PARTIAL` (scoped to what the existing
Touchline component suite already establishes); (5) actual authenticated production-route browser
verification — `UNVERIFIED`, not claimed.

**19. Visual Authority governance.** This PR touches two production route files
(`src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx`, `src/app/(app)/teams/[teamId]/page.tsx`)
plus new tests and this documentation — it does not touch `team-patterns-tab.tsx` or any other
file named in a Gate E W3 candidate's `componentOwners`, a UI Lab candidate route,
`candidate_manifest.json`, or `capture-attestation.json`. Per ADR-0159, a PR touching none of
these should report the gate's own `NOT_APPLICABLE` outcome — see the PR description for the
actual recorded result on this PR's HEAD. This record does not self-approve and does not post
`/visual-approve`/`/visual-reject`.

**20. Final adoption-unit verdict:**

| Dimension | Verdict |
|---|---|
| Production surface identified correctly (Team Detail, not Season Review) | `PASS` (corrected Gate F's own target wording) |
| Team/league-season identity and tenant isolation | `PASS` |
| Canonical completed-match eligibility (`SCHEDULED` status + `REPORTED`/`LOCKED` report) | `PASS` |
| Recent/earlier window derivation (latest 4 eligible, never cross-season) | `PASS` |
| Confidence classification (`classifyThemeConfidence()`, real DB path) | `PASS` |
| Trajectory classification (`classifyRateTrajectory()`, real DB path, GATE-E-W3-E07-TWO-WINDOWS numbers reproduced) | `PASS` |
| E07-TWO-WINDOWS base presentation | `PASS` |
| E07-INSUFFICIENT empty state, distinct from zero-completed-matches | `PASS` |
| Invalid/cross-organisation `periodId` safety | `FAIL` found, **fixed** in this PR |
| Legacy redirect shim query-string forwarding (item 7a) | `FAIL` found, **fixed** in this PR |
| Ordinary season selection reaches an organisation-scoped destination directly, independent of the legacy resolver (item 7b) | `FAIL` found, **fixed** in this PR (review-remediation round) |
| Identical pair of navigation defects in the Teams-overview shim/selector | `FAIL`, disclosed, not fixed — issue #900 (extended) |
| Compact summary / deep Patterns tab consistency | `PASS` |
| Assistant Coach excerpt separation, zero AI calls to render | `PASS` |
| Cross-surface navigation (no invented Season Review destination) | `PASS` |
| Full cross-route Back/continuity | `UNVERIFIED` — no e2e spec exists |
| Responsive / full accessibility matrix (complete composition) | `PARTIAL` |
| Authenticated production-route browser verification | `UNVERIFIED` — no deployed Test-slot preview existed for this PR's branch |
| Per-window observation-count breakdown | out of scope — undesigned `NEW_CAPABILITY`, not implemented |
| **Overall AU-E7 base-surface verdict** | **`PARTIAL`** |

The `PARTIAL` verdict reflects three real defects this PR found **and fixed** (item 6, items
7a/7b — the second found during review remediation of this same PR), an identical pair of defects
disclosed but left for a separately-owned surface (item 8, issue #900, extended), and the same
standard browser-verification/cross-route-continuity disclosure gaps already established as
acceptable by `AU-E3`/`AU-B3a`/`AU-E1`'s own precedent. It does not mean the Team Season Profile
domain layer itself is defective — the domain layer (confidence, trajectory, pattern families) was
`ALREADY_CONFORMANT` and needed no correction; every fixed defect was in route-level navigation
code, not in the ADR-0156 domain modules. Fixing item 7a (query-string forwarding) alone would
**not** have fixed item 7b (reaching an organisation-scoped destination at all for a coach with
more than one eligible organisation membership) — the two are independent, both-required
navigation properties, not one defect with two symptoms. The **complete** E07 scenario (base +
per-window breakdown) remains `PARTIAL` for an additional, independent reason beyond this unit's
own base verdict: the per-window breakdown is real UI Lab design work with no production contract
field or implementation at all, and this PR does not change that.

**21. Slice G1 completion note.** With this unit merged, all eleven Slice G1 adoption units
(`AU-A1`, `AU-A2`, `AU-A8`, `AU-D1a`, `AU-D2`, `AU-D5`, `AU-D6a`, `AU-E1`, `AU-B3a`, `AU-E3` base,
`AU-E7` base) have landed. Slice G1 is complete **within its own defined scope** — every deferred
capability named above (the `AU-E7` per-window breakdown, the `AU-E3` comparator, `AU-B4`'s
historical-pattern half) and every open correctness issue each unit disclosed (#842, #859, #860,
#862, #865, #890, #894, #896, #897, #899, #900) remain open and are **not** resolved by Slice G1's
completion. Gate G as a whole is **not** complete — Slices G2 (shared injection-seam prerequisite)
through G13 remain. The next planned slice is G2.

## Slice G2 — Shared injection-seam prerequisite

**Scope (`DEPENDENCY_GRAPH.md` §Slice G2, corrected scope):** give seven existing production
components a typed props/actions-injection alternative to their self-fetch/self-mutate pattern —
same real data shapes either way, existing self-fetching call sites unmodified. **Decision
authority: none required** ("pure refactor of existing components"); this was re-confirmed against
`DEPENDENCY_GRAPH.md` before implementation, and no ADR was created because the seam introduces no
new durable architecture decision (it follows the already-shipped `AssistantCoachHypothesisPanel`
`actions?` precedent). `AssistantCoachHypothesisPanel` itself is **excluded** (F881-01: its seam
already exists and shipped). Each seam lands as its own sequential PR so regressions stay isolated;
Slice G2 is **not** complete until all seven have landed.

| # | G2 work item (production owner) | Status | PR |
|---|---|---|---|
| 1 | `MatchTacticsPanel` (`src/components/matches/match-tactics-panel.tsx`) | `MERGED` | [#903](https://github.com/lagebj/matchboard/pull/903) @ `ce81448b14402f24e67307a68fa97b9c09ad7109` |
| 2 | `PlannedPlayingTimePanel` (`src/components/matches/match-detail/planned-playing-time-panel.tsx`) | `MERGED` | [#904](https://github.com/lagebj/matchboard/pull/904) @ `99850924591d33822270eca297aa70b4a183115e` |
| 3 | `CoachingIntentSelector` (`src/components/matches/coaching-intent-selector.tsx`) | `MERGED` | [#905](https://github.com/lagebj/matchboard/pull/905) @ `fab3120a651d9d7cd9f847256e421bdf0c1090e2` |
| 4 | `MatchFormatOverrideControls` | `MERGED` | [#908](https://github.com/lagebj/matchboard/pull/908) @ `21f283853462ec31c0dabbfce0e19dbd05bc533d` |
| 5 | `CompletedMatchAdvisorPanel` | `IMPLEMENTED_AWAITING_REVIEW` | [#910](https://github.com/lagebj/matchboard/pull/910) |
| 6 | `EventMatchLineupPanel` | `PENDING` | — |
| 7 | `FollowLiveClient` | `PENDING` | — |

**Downstream:** Slice G4 (`AU-B1`, `AU-B4` trivial-fact half) depends on the G2 seams it uses.
`AU-B1` is **not** ready for adoption until this seam is merged and verified (and the other
`AU-B1`-relevant seams — `PlannedPlayingTimePanel`, `CoachingIntentSelector`,
`MatchFormatOverrideControls`, `CompletedMatchAdvisorPanel` — have landed).

### G2 / `MatchTacticsPanel` — injection seam

**Status:** `MERGED` — PR [#903](https://github.com/lagebj/matchboard/pull/903) @ `ce81448b14402f24e67307a68fa97b9c09ad7109`,
merged 2026-12-13. This status line and the table rows above are updated by the
`PlannedPlayingTimePanel` seam PR to reflect that merge; every finding below is unchanged from when
it was written (no new verification claim is added by this reconciliation). `AU-B1` and Slice G2
remain **not** ready/complete — five of the seven G2 work items are still `PENDING`.

**1. G1 merge reconciliation.** Done in this same PR (see "Slice G1 reconciliation" under the
summary table and the "AU-E7" status line): #901 `MERGED` 2026-12-12 @ `05b94d0eb…`, verdict
`PARTIAL` unchanged, all eleven G1 units merged, G1 complete within its scope only.

**2. Exact scope.** Only the `MatchTacticsPanel` seam, plus the minimum typed extension of the
three nested controls it mounts (without which an "injected" panel would still reach production
Server Actions the moment a coach used one of them). Not in scope and not done: the other six G2
components, `AU-B1` adoption, any Gate B UI Lab scenario (`B01`/`B02` untouched, no
`candidate_manifest.json`/`capture-attestation.json` change), Match Details layout, Selection/
MatchLineup consistency (G8 / ADR-0163), optimistic concurrency (G9), schema, new AI, new
lineup/formation/position-fit algorithms.

**3. The seven component owners.** See the table above.

**4. `MatchTacticsPanel` as the first bounded PR.** Chosen first because it is the largest and
riskiest seam (11 mutations, 5 reads, 3 nested self-mutating controls) and is the core of `AU-B1`'s
`B01`/`B02` planning scenarios.

**5. Existing production data and action ownership (unchanged).** Production caller chain:
`src/app/(app)/o/[orgSlug]/matches/[matchId]/page.tsx` → `BeforeMatchOverview`
(`src/components/matches/match-detail/before-match-overview.tsx`, **not modified**) →
`MatchTacticsPanel` with `matchId`, `teamId`, `teamName`, `gameFormat`, `planningEditable`,
`selections`, `positionUsageByPlayerId` (still the page-load-time completed-match evidence reader —
not replaced or duplicated). Reads: `getSuggestFormationData`, `suggestLineupForMatch`
(`suggest-actions.ts`), `getMatchLineup` (`lineup-actions.ts`), `getMatchInsightsAction`
(`match-insights-actions.ts`), `fetchTeamConfiguration` (`domain/team-configuration/actions.ts`).
Mutations: `createMatchLineup`, `assignPlayerToSlot`, `removePlayerFromSlot`,
`changeMatchLineupFormation` (`lineup-actions.ts`); `applySuggestedLineup`,
`clearSuggestedAssignments`, `fillEmptySlots` (`suggest-actions.ts`);
`generateIntegratedMatchPlanAction` (`integrated-match-plan-actions.ts`);
`copyBestLineupToMatchAction` (`o/[orgSlug]/teams/[teamId]/best-lineup-actions/actions.ts`). Nested:
`markMatchAbsenceAction`/`clearMatchAbsenceAction` (`AbsenceControl`);
`getLeagueMatchHelperCandidatesAction`/`addLeagueMatchHelperAction`,
`getLeagueMatchGuestCandidatesAction`/`addLeagueMatchGuestAction`/`createAndAddMatchGuestAction`
(`AddPlayerDialog`); `getFormationsForFormat`/`duplicateFormation`/`archiveFormation` plus
`/formations/new` and `/formations/[id]/edit` links (`FormationLibraryDrawer`). `toggleSlotLock`
was reachable only from the panel's dead `_handleToggleLock` handler (unreferenced since PR #64,
underscore-prefixed only to silence the unused-variable lint) — removed together with the equally
dead `_isPickerLocked`, rather than adding injected coverage for unreachable code.

**6. Injected-state contract** (`src/components/matches/match-tactics-panel-injection.ts`,
`MatchTacticsInitialData`, read once at mount): `{ status: "loading" }` runs the normal load
sequence through the injected reads; `{ status: "failed", error }` starts in the error state and
waits for Retry; `{ status: "loaded", formationData, lineup, kitColor, matchInsights }` seeds every
piece of state the production load would fetch — `lineup: null` is "no lineup yet" (formation
chooser), never a signal to fetch. The panel's single lineup representation is the exported
`MatchTacticsLineup` (the former component-local `LineupData`); production Server Action results
are normalized into it at one boundary (`normalizeLineup()`, replacing four scattered
`as unknown as LineupData` casts with a type-checked `benchPlayerIds` `Json` → `string[]`
narrowing). Formation options and the formation suggestion reuse `SuggestFormationInput`/
`FormationSuggestion`/`LineupSuggestion` from `@/lib/formations/suggest`; Match Insights reuse
`MatchInsightsViewModel` — no second representation of any of them.

**7. Injected-actions contract.** `MatchTacticsInjection = { initialData, reads, actions, controls,
onSquadChanged }`. `reads` (5) and `actions` (9) mirror the production Server Actions one-for-one
(same parameters, same success/failure shapes, e.g. `generateIntegratedMatchPlan` returns
`{ success: false, error }`, the others throw). Atomic: every member is required — there is no
`Partial<…>` — and `assertMatchTacticsInjection()` fails closed at mount (and on every new
injection object) naming each missing handler or missing initial-data field; a compile-time
exhaustiveness check keeps that runtime key list from falling behind the types. The mode is decided
once at mount (`useState`); adding/removing `injection` later throws instead of switching data
sources. Handlers are bound through a ref, so a caller passing a new `injection` identity on every
render changes neither the mode nor triggers any re-fetch. Not `NODE_ENV`-dependent.

**8. Nested control handling.** `AbsenceControl` gained an optional `actions`
(`AbsenceControlActions`), `AddPlayerDialog` an optional `operations` (`AddPlayerDialogOperations`,
all five operations), `FormationLibraryDrawer` an optional `operations`
(`FormationLibraryOperations`). Each is all-or-nothing and absent = unchanged production behavior.
The panel passes them (via `injection.controls`) only in injected mode. In injected mode
`router.refresh()` is replaced by the caller's `onSquadChanged` (the caller owns `selections`, as
the server component does in production). **Formation-library navigation** (brief §13): in
injected mode "Create new formation" and "Edit" render as buttons that call the caller-supplied
`openFormationCreator(gameFormat)`/`openFormationEditor(formationId)` instead of plain
`/formations/...` links, so a synthetic fixture formation id can never become a real production edit
target. What those callbacks do (e.g. nothing, or a fixture notice) is the caller's decision —
there is no injected formation **builder**; that full-page canvas remains production-only.

**9. Production backward compatibility.** `BeforeMatchOverview` and every other production caller
compile and run unmodified; no wrapper is required. Without `injection`, the same Server Actions
are called with the same arguments in the same order (kit colour fire-and-forget, then formation
data, then lineup; Match Insights on mount and after every lineup mutation). **One deliberate,
disclosed production behavior change (same-branch defect fix):** the render order checked
`!loaded` before `error`, so a failed initial load showed "Loading formation data…" indefinitely
and its Retry control was unreachable. The failed-load state now renders the existing error banner
+ Retry (Retry re-runs the same production load). A new production test was shown red against the
previous component and green after.

**10. Server-side authority and permission preservation.** Unchanged: authentication, organisation
scope, group access, planning boundary, eligibility, lineup/formation validation, persistence and
audit all remain in the Server Actions. Client-side injection is not an authorization mechanism and
nothing was moved into the component. `planningEditable` remains the sole presentation-side edit
gate. While inventorying the actions, a real pre-existing server-side gap was found and **disclosed,
not fixed** (it would change a Server Action authority boundary, out of this seam's scope):
`copyBestLineupToMatchAction` skips the planning-boundary and match/team group-access checks every
sibling lineup mutation enforces — issue [#902](https://github.com/lagebj/matchboard/issues/902).

**11. No-production-call verification.** `match-tactics-panel-injected.test.tsx` replaces **every**
production entry point reachable from the panel and its nested controls (25 Server Action exports
across 10 modules — every one the panel and its nested controls import — plus `router.refresh`)
with spies that record and throw; an `afterEach`
asserts both stayed at zero for every test. As a control, the same suite fails 16/16 against the
pre-seam component.

**12. Loading, error and refresh behavior.** Preserved: initial loading, pending states
(`useTransition`), success state updates, error banners (prior valid lineup kept on failure),
lineup refresh then Match Insights refresh after each mutation (injected source in injected mode),
absence/addition refresh. A failed or throwing Match Insights read keeps the last good insights and
the lineup. No new concurrency framework; no G9 optimistic-concurrency claim.

**13–14. Test results.** Existing `match-tactics-panel.test.tsx` cases pass unmodified; four
production-mode cases were added (production load path, production assign + lineup/insights
refresh, production mutation error, failed-load Retry). New `match-tactics-panel-injected.test.tsx`:
16 cases — A (loaded lineup, no reads), A2 (`loading` → injected reads once each), A3 (`failed` →
Retry), B (`lineup: null` → chooser → injected create), C (assign via real picker → injected
action, lineup + insights refreshed from injected source), C2 (formation change), D (thrown
injected failure, prior lineup kept), D2 (`{ success: false }` result), E (planning closed), F
(absence → injected action, `onSquadChanged`, eligibility updated, no route refresh), G/G2 (real
Add player dialog: candidates + helper add + guest create; failure stays in dialog), H (real
formation library: load, duplicate, Edit/Create routed to callbacks, no `/formations` links), I/I2/
I3 (completeness guard, fail-closed mount, no mode switch). Full-suite results: see the PR
description (recorded against the exact final HEAD).

**15. Visual Authority.** `src/components/matches/match-tactics-panel.tsx` and its nested controls
are outside the gate's applicability prefixes (`src/components/touchline/`,
`src/components/matches/match-detail/`, `src/components/matches/match-insights/`,
`src/app/dev/ui-lab/`, UI Lab manifests/attestations); no UI Lab candidate, manifest or
attestation is touched. The gate's actual recorded result on this PR's head is reported in the PR
description; this record does not self-approve and does not post `/visual-approve`/`/visual-reject`.

**16. Remaining G2 components.** Six, all `PENDING` (table above).

**17. Downstream `AU-B1`.** The seam is designed so `AU-B1` can mount the real panel in `B01`/`B02`
by supplying a `MatchTacticsInjection` built from the exported types — no further data/action
refactor of this component should be needed. `AU-B1` adoption itself (fixture composition,
scenario rewrite, visual re-approval) is **not** done here and remains blocked on this PR merging
and on the other `AU-B1`-relevant seams.

**18. Defects found and separately tracked.** Issue #902 (server-side, disclosed above). Fixed in
this branch: the unreachable failed-load/Retry state (item 9). Noted, not filed (cosmetic
accessibility nit, pre-existing): the Tactics "Formation" `<label>` is not programmatically
associated with its `<select>`.

**19. Overall work-item verdict:**

| Dimension | Verdict |
|---|---|
| Typed, atomic injected mode on the real component (no copy) | `PASS` |
| Production callers unmodified; production path unchanged by default | `PASS` (one disclosed failed-load render fix) |
| No production read/mutation/route refresh in injected mode (spy-verified) | `PASS` |
| Nested controls (absence, match-day addition, formation library) isolated | `PASS` |
| Formation builder create/edit inside a fixture | Not supported by design — routed to caller callbacks |
| Server-side authority preserved | `PASS` (pre-existing gap disclosed as #902) |
| Component/unit tests | `PASS` (see PR for full-suite results) |
| Authenticated production-route browser verification | `UNVERIFIED` — not run |
| **Overall G2 / `MatchTacticsPanel` seam verdict** | **`MERGED`** (verdict content unchanged by the merge-reconciliation above) |

### G2 / `PlannedPlayingTimePanel` — injection seam

**Status:** `MERGED` — PR [#904](https://github.com/lagebj/matchboard/pull/904) @ `99850924591d33822270eca297aa70b4a183115e`,
merged 2026-12-14. This status line and the table rows above are updated by the
`CoachingIntentSelector` seam PR to reflect that merge; every finding below is unchanged from when
it was written (no new verification claim is added by this reconciliation). `AU-B1` and Slice G2
remain **not** ready/complete — four of the seven G2 work items are still `PENDING`.

**1. Exact scope.** Only the `PlannedPlayingTimePanel` seam. `PlannedPlayingTimePanel` has no
mutations and no nested self-mutating controls (unlike `MatchTacticsPanel`), so the contract is a
single typed read function plus a mount-time initial-data seed — not a reproduction of the first
seam's full interface. Not in scope and not done: the other five G2 components, `AU-B1` adoption,
any Gate B UI Lab scenario (`b01-planned-ready`/`b02-planned-incomplete` untouched, no
`candidate_manifest.json`/`capture-attestation.json` change), the canonical planned-minutes
calculation, rotation-plan persistence/mutation, schema changes.

**2. Existing production data and action ownership (unchanged).** Production caller chain:
`BeforeMatchOverview` (`src/components/matches/match-detail/before-match-overview.tsx`, **not
modified**) → `PlannedPlayingTimePanel` with `matchId`, `teamId`, `squadPlayers` → the existing
`getPlannedPlayingTimeAction(matchId, teamId)` Server Action
(`src/app/(app)/matches/planned-rotation-actions.ts`) → the canonical
`getPlannedMinutesProjectionForMatch()` (`src/lib/planned-rotation/planned-rotation.ts`, itself
calling `projectPlannedMinutesForSquad`/`projectPlannedMinutes`, **not modified**). The panel
continues to self-fetch on mount in production — intentionally preserved so a coach returning from
the separate Rotations tab always sees the current persisted projection, never page-load-time data.

**3. Canonical result contract.** Reused exactly, via a type-only derivation rather than a
redeclaration: `PlannedPlayingTimeResult = Awaited<ReturnType<typeof getPlannedPlayingTimeAction>>`
(`planned-playing-time-panel-injection.ts`). `hasLineup` stays a strict discriminated-union
boolean — never broadened to nullable/optional — so "no lineup" and "lineup exists but every row
reads zero minutes" remain the two distinct conditions the production domain layer already
distinguishes.

**4. Injected-state contract.** `PlannedPlayingTimeInitialData`, read once at mount: `{ status:
"loading" }` runs the normal load sequence through the injected `read`; `{ status: "resolved",
result }` seeds the rendered state immediately and never calls `read` for this mount. A resolved
seed is explicitly frozen for the life of the mount — a later `matchId`/`teamId` change does not
re-trigger a read in that case; a different match/team requires a keyed remount, which is
documented in the injection file's own doc comment rather than left as an implicit assumption.

**5. Injected-read contract.** `PlannedPlayingTimeInjection = { initial, read }` — one function,
mirroring the production Server Action's own parameters and result shape one-for-one. Atomic: both
members are required (no `Partial<…>`), and `assertPlannedPlayingTimeInjection()` fails closed at
mount (and on every new injection object) naming any missing piece. The mode is decided once at
mount (`useState`); adding/removing `injection` later throws instead of switching data sources,
exactly as `MatchTacticsPanel` does. `read` is bound through a ref (`getInjection()`), so a caller
passing a new `injection` object identity on every render changes neither the mode nor
re-triggers a fetch.

**6. Production backward compatibility.** `BeforeMatchOverview` and its existing test
(`before-match-overview.test.tsx`, which already mocks the whole panel module) compile and run
unmodified; no wrapper or prop change was needed at that call site. Without `injection`, the same
Server Action is called with the same two arguments on the same mount/identity-change schedule as
before.

**7. A small, disclosed reliability correction (not a behavior change in practice).** The prior
component awaited `getPlannedPlayingTimeAction()` with no surrounding `try`/`catch`; that was safe
only because the action itself never throws (it already wraps its own body in `try`/`catch` and
resolves to `{ success: false, error }`). The new single read path (`read()`) used by both modes is
now wrapped in one `try`/`catch` in the component's effect, so an injected `read` that throws or
returns a rejected promise gets the same controlled error rendering a `{ success: false }` result
already got — regression-tested by Test E in the new injected-mode suite. No production-observable
change results from this, since production's own action never throws.

**8. Server-side authority and permission preservation.** Unchanged: authentication, organisation
scope, match lookup, and the lineup/rotation-plan resolution all remain in
`getPlannedPlayingTimeAction()` and `getPlannedMinutesProjectionForMatch()`. Client-side injection
is not an authorization mechanism; a fixture result is not a persisted projection, and no synthetic
id is ever passed into the production Server Action as an implicit fallback.

**9. No-production-call verification.** The new `planned-playing-time-panel-injected.test.tsx`
mocks `getPlannedPlayingTimeAction` with a spy and asserts it is never called across every injected
test case (resolved, loading, no-lineup, explicit failure, thrown failure, cancellation, identity
change, stable-injection-identity, incomplete-injection). As a control, the incomplete-injection
test (`I`) also proves the fail-closed guard runs *before* any read is attempted.

**10. Loading, error, no-lineup and cancellation behavior.** Preserved: loading text, the existing
no-lineup message, the existing error-wording convention, row ordering, rounded minutes, position
summary collapsing (`formatPlannedPositionSummary`, unchanged), and the zero-minutes/no-lineup
distinction. Stale-response protection (an effect-local `cancelled` flag) is preserved unchanged for
the `loading`-initial-data case; the `resolved`-initial-data case is protected instead by never
issuing a second read at all (item 4).

**11. Test results.** Existing `planned-playing-time-panel.test.tsx` (8 cases: position-summary
formatting ×4, loading/no-lineup/error/ready production-path states) pass unmodified. New
`planned-playing-time-panel-injected.test.tsx`: 11 cases (A resolved-no-read, B injected-loading, C
no-lineup, D explicit failure, E thrown failure, F unmount-before-resolve, G older-match
non-overwrite, H stable-injection-identity no-refetch, I incomplete-injection fail-closed, J
production-path compatibility, K real-shaped projection rendering). `before-match-overview.test.tsx`
passes unmodified (3 cases). Full local run: `npx vitest run --config vitest.config.components.ts`
against all three files — 27/27 passing. Full-suite `npm run validate` results are recorded in the
PR description against the exact final HEAD.

**12. Visual Authority.** Unlike the `MatchTacticsPanel` seam, this PR's production files
(`src/components/matches/match-detail/planned-playing-time-panel.tsx` and the new
`planned-playing-time-panel-injection.ts`) **are** inside the gate's `src/components/matches/
match-detail/` applicability prefix, so the Visual Authority Gate applies to this PR even though no
rendered JSX changed. The gate's actual recorded result on this PR's final head is reported in the
PR description; this record does not self-approve and does not post `/visual-approve`/
`/visual-reject`.

**13. Gate B adoption remains deferred.** `b01-planned-ready`/`b02-planned-incomplete`
(`src/app/dev/ui-lab/gate-b/`) are untouched — their approved candidate manifests and capture
attestations are not modified. The Gate B W1 finding that `PlannedPlayingTimePanel` was not
fixture-injectable is now **historically accurate but technically resolved**: the seam exists, but
no Gate B scenario has adopted the real component yet. That adoption (fixture composition, scenario
rewrite, visual re-approval) is `AU-B1` work and is not done here.

**14. Remaining G2 components.** Four, all `PENDING`: `MatchFormatOverrideControls`,
`CompletedMatchAdvisorPanel`, `EventMatchLineupPanel`, `FollowLiveClient`. `CoachingIntentSelector`
is the next unit — see "G2 / `CoachingIntentSelector` — injection seam" below.

**15. Defects found and separately tracked.** None found in this unit beyond the disclosed
reliability correction in item 7 (same-branch, not filed as an issue).

**16. Overall work-item verdict:**

| Dimension | Verdict |
|---|---|
| Typed, atomic injected mode on the real component (no copy) | `PASS` |
| Production callers unmodified; production self-fetch path unchanged by default | `PASS` |
| No production read in injected mode (spy-verified) | `PASS` |
| No-lineup vs. zero-minutes distinction preserved | `PASS` |
| Canonical planned-minutes engine untouched | `PASS` |
| Server-side authority preserved | `PASS` |
| Component/unit tests | `PASS` (27/27, see PR for full-suite results) |
| Authenticated production-route browser verification | `UNVERIFIED` — not run |
| Gate B scenario adoption (`AU-B1`) | Deferred, not started — item 13 |

| **Overall G2 / `PlannedPlayingTimePanel` seam verdict** | **`MERGED`** (verdict content unchanged by the merge-reconciliation above) |

### G2 / `CoachingIntentSelector` — injection seam

**Status:** `MERGED` — PR [#905](https://github.com/lagebj/matchboard/pull/905) @ `fab3120a651d9d7cd9f847256e421bdf0c1090e2`,
merged 2026-12-14. This status line, the table rows above, and the verdict table below are updated
by this reconciliation to reflect that merge; every finding below is unchanged from when it was
written (no new verification claim is added by this reconciliation). `AU-B1` and Slice G2 remain
**not** ready/complete — four of the seven G2 work items are still `PENDING`.

**Review remediation round (same PR, before merge).** An independent review of this PR's original
HEAD (`5bf385b82acda4b01f6ab969449f4ebff30e73b5`) found two real findings, both fixed in this same
branch — no new PR was opened:

- **Finding 1 (merge blocker):** `RoundBoard` forwarded its whole `commands` object straight
  through to `CoachingIntentSelector` as the legacy override pair. A board clearly using injected
  `commands` for *other* operations (e.g. `commands={{ removePlayerFromMatch: fixtureRemove }}`,
  or even a bare `commands={{}}`) but omitting both coaching-intent fields left both selector
  overrides `undefined` — which the selector correctly reads as "no override supplied at all",
  i.e. production mode. The new `round-board.test.tsx` coverage this PR originally shipped with
  had actually encoded this as the *expected* behavior (a test literally asserting the production
  fallback it should have been proving didn't happen). See item 5 below for the fix.
- **Finding 2 (contract inconsistency):** the selector's own mode-stability check tracked only
  `"production" | "injected"`, so a selector mounted with the legacy override pair could switch to
  the new `injection` prop (or vice versa) without remounting and without tripping the check —
  both collapsed to the same `"injected"` mode, even though the component's own doc comment
  already promised the mutation source is fixed at mount. See item 4 below for the fix.

No regression to the already-accepted behavior from the original review (truthful mutation
results, scope-identity safety, atomic legacy-pair/injection validation, production-path
preservation, inherited-intent non-fabrication) — both fixes are additive narrowing of what
counts as a valid, stable source, not a change to any of that.

**1. Exact scope.** Only the `CoachingIntentSelector` seam, plus the minimum compatibility work to
retire its existing per-operation fallback risk. Not in scope and not done: the other four G2
components, `AU-B1` adoption, any new coaching-intent category/domain model/inheritance rule, and
any change to `setCoachingIntentAction`/`removeCoachingIntentAction` themselves.

**2. Existing Gate C W2 (P1-06) mechanism and its gap.** The selector already accepted
`setCoachingIntentCommand`/`removeCoachingIntentCommand`, two independently optional per-operation
overrides introduced so `RoundBoard` fixtures could avoid the selector's own dynamic import of its
real Server Actions. Because the two overrides were independent, a caller supplying only one (e.g.
a `RoundBoardCommands` object with `setCoachingIntent` but not `removeCoachingIntent` — both fields
are independently optional on that type) left the component able to use the supplied fixture for
one operation and silently fall back to the real, authenticated Server Action for the other. This
was a real, reachable residual boundary, not a hypothetical: `MatchColumn` forwards the whole
`coachingIntentCommands` object straight through as the two props, with no completeness check at
either boundary.

**3. New atomic injection contract.** `coaching-intent-selector-injection.ts` adds
`CoachingIntentInjection = { actions: { setCoachingIntent, removeCoachingIntent } }`, mirroring the
two Server Actions' own parameters and result shape one-for-one. No `Partial<…>` anywhere;
`assertCoachingIntentInjection()` fails closed, naming any missing operation.

**4. Legacy override compatibility, made atomic — and source-kind-stable (review finding 2,
fixed).** The selector keeps accepting `setCoachingIntentCommand`/`removeCoachingIntentCommand`
for the existing `RoundBoard` caller, and `resolveCoachingIntentSource()` (in
`coaching-intent-selector.tsx`, renamed from `resolveCoachingIntentMode()` during remediation)
normalizes all three possible input combinations into one decision and throws for every invalid
one: both overrides supplied together is accepted (normalized into one atomic injected action
source); exactly one supplied throws (`"...must both be supplied together..."`); `injection`
together with either legacy prop throws (`"...supply either \`injection\` or the legacy...not
both"`); neither supplied is production mode, unchanged. The resolved value is now a *source kind*
— `"production" | "legacy" | "injection"` — not merely "production vs. injected", and that kind
(not just whether it's injected) is what's fixed at mount and re-compared every render: switching
from the legacy pair to `injection`, or from `injection` to the legacy pair, on an already-mounted
selector now throws exactly like a production↔injected switch does, instead of silently
succeeding because both used to collapse into the same `"injected"` mode. Re-rendering with a new
object/new function identities *within* the same source kind remains valid and causes no mutation,
reset, or remount (Tests L5 and P). `RoundBoardCommands`/`MatchColumn`'s existing forwarding
(`coachingIntentCommands?.setCoachingIntent`/`removeCoachingIntent`) is untouched — the hardening
is entirely inside the selector, so a fixture harness supplying both (the existing
`round-board-fixture-harness.tsx` does) is unaffected, and a fixture supplying only one now fails
closed instead of reaching the real action for the other.

**5. Round Board integration boundary (verified, not just the selector's own unit tests;
review finding 1, fixed).** The original version of this PR forwarded `commands` straight through
to `CoachingIntentSelector` as `coachingIntentCommands`, which meant a board using `commands` for
other operations but omitting both coaching-intent fields silently used the real
`setCoachingIntentAction`/`removeCoachingIntentAction` — reachable, not hypothetical, and the
original `round-board.test.tsx` coverage had encoded that fallback as the expected behavior. Fixed
by `resolveRoundBoardCoachingIntentOverrides()` in `round-board.tsx`, called once per render before
any match renders: `commands` entirely omitted still resolves to `undefined` (true production,
unchanged); `commands` supplied with a complete coaching-intent pair passes it through unchanged
(the existing Gate C fixture behavior); any other shape — exactly one of the two, or `commands`
present but covering neither (including a bare `commands={{}}`) — throws before any match's
selector renders. `round-board.test.tsx`'s "CoachingIntentSelector boundary (Gate G G2)" describe
block now covers all five rows of the required table: `commands` omitted (production), a complete
pair (injected, no real-action calls), set-only, remove-only, and "exists but covers neither"
(including the bare-`{}` case) — the last three all fail closed via an error boundary
(`CaptureError`), asserted to never call either real action.

**6. Production mode and Match Details compatibility.** `before-match-overview.tsx` (not modified)
calls the selector with neither `injection` nor either legacy override; production behavior is
unchanged — same two Server Actions, same arguments, same self-managed local selection state.
`before-match-overview.test.tsx` (which already mocks the whole selector module) passes unmodified.

**7. Mutation result and error-handling correction (same in both modes).** The prior `handleSet()`
updated the displayed selection unconditionally, even when the mutation reported failure — a
rejected `set` could still render as saved. The corrected behavior (both modes, same code path):
the displayed selection updates only after a *successful* result; a failure (returned or thrown)
preserves the previous committed selection and shows the error; both `set` and `remove` are now
wrapped in `try`/`catch` so a thrown/rejected injected handler is handled exactly like a returned
`{ success: false }` result, with no unhandled rejection and no production fallback.

**8. Scope-identity safety.** A mounted selector's local selection is authoritative for its current
scope (it already reflects the outcome of the coach's own last mutation) — `currentIntent`/
`currentIntentId` changing on their own, with the scope unchanged, do not reset it. A genuine scope
change (`scopeType`/`scopeId` identity) does reset the displayed selection to the new scope's
`currentIntent`, using React's render-phase state-adjustment pattern rather than an extra effect
tick. A pending set/remove whose scope has since changed discards its result instead of applying it
to the new scope — this is the one new behavior beyond the pre-existing contract, added because
`MatchColumn`/`MatchLane` nest the selector without a `key` tied to `match.matchId` at the selector
level itself (only the enclosing `MatchLane` is keyed).

**9. Persisted-identity limitation (disclosed, not fixed here).** `removeCoachingIntentAction`
requires a real persisted `CoachingIntent.id`; `setCoachingIntentAction` does not return one. A
coach who sets a new intent and then tries to remove it in the same mount, before any surrounding
page refresh updates `currentIntentId`, cannot do so from this component — `currentIntentId` is
simply absent, and the component correctly declines to fabricate one (verified by Test O in the
injected suite and the equivalent production test). In practice this is substantially mitigated
already: `setCoachingIntentAction`/`removeCoachingIntentAction` both call `revalidatePath()` for
every route that renders a coaching-intent value, and `RoundBoard`/Match Details are both
server-rendered pages, so a coach's next navigation (or the Round Board's own post-mutation
refresh) picks up the new `currentIntentId` from the server. The in-mount window is real but
narrow, and is the same limitation the pre-existing component already had — this PR does not widen
or narrow it, and does not change the Server Action response contract or add a new read to close it
here. **Not filed as a new issue**: it is identical to the component's pre-existing behavior, not a
regression introduced by this seam, and the Server Action maintainers may reasonably choose to
close it (e.g. by returning the created id) as part of a future, separately-scoped change.

**10. Security and authority preservation.** `src/app/(app)/matches/[matchId]/coaching-actions/
actions.ts` is unmodified. Authentication, organisation scope, scope-ownership lookup, and
team-group access (`requireTeamGroupAccess` for a `TEAM`-scoped intent) all remain exactly where
they were. Client-side injection is not an authorization mechanism; no synthetic fixture id is ever
passed to a real Server Action as an implicit fallback for a missing handler.

**11. Visual Authority.** `coaching-intent-selector.tsx` and the new
`coaching-intent-selector-injection.ts` both live under `src/components/matches/` directly, not
under any of the classifier's three configured shared prefixes (`src/components/touchline/`,
`src/components/matches/match-detail/`, `src/components/matches/match-insights/` —
`scripts/visual-authority/classify.mjs`). No UI Lab scenario file, candidate manifest, or capture
attestation is touched by this PR. The gate's actual recorded result on this PR's final head is
reported in the PR description; this record does not self-approve and does not post
`/visual-approve`/`/visual-reject`.

**12. No-production-call verification.** `coaching-intent-selector-injected.test.tsx` mocks both
`setCoachingIntentAction` and `removeCoachingIntentAction` with throwing spies and asserts neither
is ever called across every injected case (initial selected/empty, successful/rejected/thrown set,
successful/rejected/thrown remove, set-only/remove-only legacy partial, incomplete new-style
injection, production↔injected mode-switch in both directions (L1/L2), legacy↔injection
source-kind-switch in both directions (L3/L4), same-source-kind-with-new-handlers remaining valid
(L5), pending/disabled, since-changed-scope, inherited-intent non-fabrication, stable-identity
no-spurious-call, legacy-pair compatibility, and the injection-plus-legacy ambiguous combination).
`round-board.test.tsx` adds the integration-boundary proof described in item 5, covering all five
rows of the required Round Board table with throwing spies for both real actions.

**13. Test results.** New `coaching-intent-selector.test.tsx` (production mode, 8 cases — initial
state, successful/failed/thrown set, successful/failed remove, pending/disabled, inherited-intent
non-fabrication). `coaching-intent-selector-injected.test.tsx` (22 cases: the original 19 — letters
A-Q plus the ambiguous-combination case — plus 3 added during remediation: L3/L4
legacy↔injection source-kind-switch, L5 same-kind-with-new-handlers). `round-board.test.tsx`:
the "CoachingIntentSelector boundary (Gate G G2)" describe block grew from 3 to 6 cases during
remediation (production-no-`commands`, complete pair, set-only, remove-only, `commands` covering
neither field, and a bare `commands={{}}`), 57/57 passing overall for the file.
`before-match-overview.test.tsx`: 8/8 passing, unmodified. Full local run: `npx vitest run
--config vitest.config.components.ts` against all four files — 95/95 passing. Full-suite `npm run
validate`/`npm test` results are recorded in the PR description against the exact final HEAD.

**14. Gate B adoption remains deferred.** No Gate B UI Lab scenario is touched by this PR.

**15. Remaining G2 components.** Four, all `PENDING`: `MatchFormatOverrideControls`,
`CompletedMatchAdvisorPanel`, `EventMatchLineupPanel`, `FollowLiveClient`.

**16. Defects found and separately tracked.** The two review-remediation findings above (Round
Board production fallback on an incomplete/absent coaching-intent pair; legacy↔injection
source-kind switching without remounting) were both found during independent review of this PR's
own original HEAD and fixed in this same branch before merge — not filed as separate issues, since
they are corrections to this PR's own not-yet-merged implementation, not pre-existing production
defects. No other defect found beyond the disclosed, not-fixed-here persisted-identity limitation
in item 9 (deliberately not filed as a new issue — see that item for why).

**17. Overall work-item verdict:**

| Dimension | Verdict |
|---|---|
| Typed, atomic injected mode on the real component (no copy, no new selector) | `PASS` |
| Legacy override pair accepted only atomically; partial pair fails closed | `PASS` |
| Ambiguous `injection` + legacy combination fails closed | `PASS` |
| Mutation source *kind* (not just production-vs-injected) fixed at mount | `PASS` (review finding 2, fixed) |
| Production callers unmodified; production path unchanged by default | `PASS` |
| No production Server Action call in injected mode (spy-verified) | `PASS` |
| Round Board integration boundary never grants production access on an incomplete/absent pair | `PASS` (review finding 1, fixed) |
| Mutation-result truthfulness (failure never reads as saved) | `PASS` |
| Scope-identity safety (no cross-scope result application) | `PASS` |
| Server-side authority preserved; no fabricated ids | `PASS` |
| Component/integration tests | `PASS` (95/95, see PR for full-suite results) |
| Authenticated production-route browser verification | `UNVERIFIED` — not run |
| Gate B scenario adoption (`AU-B1`) | Deferred, not started |

| **Overall G2 / `CoachingIntentSelector` seam verdict** | **`MERGED`** (verdict content unchanged by this merge-reconciliation) |

### G2 / `MatchFormatOverrideControls` — injection seam

**Status:** `MERGED` — PR [#908](https://github.com/lagebj/matchboard/pull/908) @ `21f283853462ec31c0dabbfce0e19dbd05bc533d`,
merged 2026-12-15. This status line, the table rows above, and the verdict tables below are
updated by this reconciliation to reflect that merge; every finding below (including the
remediation round) is unchanged from when it was written — no new verification claim is added by
this reconciliation. `AU-B1` and Slice G2 remain **not** ready/complete — three of the seven G2
work items are still `PENDING`: `CompletedMatchAdvisorPanel`, `EventMatchLineupPanel`,
`FollowLiveClient`.

**1. Exact implementation scope.** Only the `MatchFormatOverrideControls` seam. Unlike `MatchTacticsPanel`/`PlannedPlayingTimePanel`, this component already receives every read-side value as props (`matchOverride`, `inheritedFormat`, `liveReportingStarted`, `frozenFormat`) — it never self-fetches, so there is no initial-data/read contract to add, only the single mutation. Not in scope and not done: the other three G2 components, `AU-B1` adoption, any Gate B UI Lab scenario, the match-format domain model, inheritance rules, Live Reporting lifecycle, or the Match Details layout.

**2. Production component and caller.** `src/components/matches/match-format-override-controls.tsx`, mounted unmodified by `BeforeMatchOverview` (`src/components/matches/match-detail/before-match-overview.tsx`, **not modified**) with `matchId`, `matchOverride`, `inheritedFormat`, `liveReportingStarted`, `frozenFormat` — the same five props as before plus the new optional `injection`.

**3. Existing Server Action and domain ownership (unchanged).** `updateMatchFormatOverrideAction` (`src/app/(app)/matches/actions.ts`) resolves the actor, sets tenant context, requires mutation role and match-group access, then delegates to `updateMatchFormatOverride()`/`getMatchFormatOverrideState()` (`src/lib/matches/match-format-override.ts`), which own validation (`validateMatchFormatDefinition`, `src/lib/live-match/match-format.ts`), the Match > Team > LeagueSeason precedence walk, and the Live Reporting freeze check. None of these were changed by this PR.

**4. Typed injection contract.** `src/components/matches/match-format-override-controls-injection.ts` adds `MatchFormatOverrideInjection = { update: (matchId, format: MatchFormatDefinition | null) => Promise<MatchFormatOverrideResult> }`, where `MatchFormatOverrideResult = Awaited<ReturnType<typeof updateMatchFormatOverrideAction>>` — the exact production result type, reused rather than reinvented. No `Partial<...>`; a compile-time exhaustiveness check keeps the runtime key list (`ACTION_KEYS`) from falling behind the type.

**5. Runtime injection validation.** `assertMatchFormatOverrideInjection()` fails closed when `injection.update` is missing or not a function, naming the problem, before any mutation can occur (regression-tested).

**6. Execution-mode stability.** The mode (`injectedAtMount`) is decided once via `useState`, re-compared every render; adding or removing `injection` on a mounted instance throws rather than silently switching mutation sources (same pattern as `MatchTacticsPanel`/`CoachingIntentSelector`). The injected `update` handler itself is held in a ref updated after each commit, so a new-but-equivalent `injection` object on every render changes neither the mode nor triggers a mutation.

**7. Existing prop-driven initial state, preserved.** `current`/`savedOverride`/`isEditing`/`error`/`isPending` (`useTransition`) are unchanged in shape and meaning. No second read path, no self-fetch, no polling was introduced.

**8. Complete-format save behavior, preserved and hardened.** "Use this match format" always sends the full three-field draft to `runUpdate()` (production action or `injection.update`, chosen by mode). The displayed override updates only after a successful result; a failure (returned or thrown) preserves the previous saved override and shows the error — both the synchronous return-value and the thrown-exception paths are now wrapped in one `try`/`catch` (the original production code had no exception handling at all; this is the one disclosed, same-branch reliability correction, exercised by test P8/I7/I8, with no production-observable behavior change since the real Server Action never throws).

**9. Clear-to-inherit behavior, preserved.** "Use inherited format" always sends `null`, never the inherited values as a new override — verified by both the production and injected test suites (P6/I3/I4).

**10. Legacy unconfigured behavior, preserved.** With neither a match override nor an inherited format, the display-mode branch renders "Not configured"; the editor's `DEFAULT_DRAFT` convenience value is never shown as persisted configuration outside the open editor (P3).

**11. Frozen Live Reporting behavior, preserved and hardened for stale async results.** The `liveReportingStarted` early-return branch is unchanged: it renders the frozen snapshot (or the legacy "Not configured (legacy live session)" message when no snapshot exists) with no editable controls, in both modes. New: a `frozenRef` mirrors `liveReportingStarted` on every render; `handleSave`'s continuation discards its result (success, failure, or thrown) whenever `frozenRef.current` is true by the time it resolves — so a mutation already in flight when Live Reporting starts cannot apply a misleading editable/saved result after the transition (I17/I18).

**12. Error and pending-state handling, preserved.** `useTransition` still gates "Use this match format"/"Use inherited format"/"Cancel" while pending. A returned failure and a thrown exception now produce the identical error-rendering path (item 8).

**13. Match identity and stale-result handling — new.** A `matchId` change (not an equivalent-object-identity change of `matchOverride`/`inheritedFormat` for the *same* match, which intentionally leaves local state untouched) resets `isEditing`/`error`/`current`/`savedOverride` to the new match's server-provided state during render (the same "adjust state during render" pattern `CoachingIntentSelector` uses for scope identity). A `matchIdRef` guards `handleSave`'s continuation the same way `frozenRef` does: a pending mutation started for match A is discarded if the component's `matchId` has since changed, so a slow mutation can never apply to the wrong match (I14).

**14. No-production-action evidence.** Both new test files mock `updateMatchFormatOverrideAction` with a throwing spy; every injected-mode test case asserts it is never called, including the fail-closed/mode-stability cases.

**15. Production-mode tests.** `match-format-override-controls.test.tsx`, 11 cases: match-specific override, inherited format, unconfigured (never the editor's fallback draft), opening the editor with existing values, successful save (exact args + display), successful clear (exact args + display), failed update (error shown, prior override kept), thrown action (controlled error), pending-state button disabling, frozen configured match, frozen legacy match.

**16. Injected-mode tests.** `match-format-override-controls-injected.test.tsx`, 19 cases: no call on mount; successful save/clear with exact args; clear-to-unconfigured; rejected save/clear; thrown save/clear; pending operation; stale match identity (I14); frozen configured/legacy match with no injected calls; editable-to-frozen transition (I17); a pending result resolving after a freeze transition (I18); existing periods/duration input bounds (I20); plus a fail-closed/mode-stability describe block (incomplete injection, injection removed after mount, injection added after mount, a new-but-equivalent injection object triggering no mutation and not disturbing an in-progress edit).

**17. Existing domain regression tests, untouched and still green.** `match-format-override.test.ts`, `match-format.test.ts`, `format-snapshot.test.ts` — all pass unmodified; none of `src/app/(app)/matches/actions.ts`, `src/lib/matches/match-format-override.ts`, `src/lib/live-match/match-format.ts` were changed.

**18. Match Details compatibility.** `before-match-overview.tsx` is unmodified; `before-match-overview.test.tsx` (which already mocks the whole `match-format-override-controls` module) passes unmodified.

**19. Server-side authority preservation.** Authentication, tenant scope, match-group access, canonical validation, the precedence walk, and the Live Reporting freeze check all remain exactly where they were — in the Server Action and domain module. Client-side injection is not an authorization mechanism; no synthetic fixture id is ever passed to the real Server Action as an implicit fallback.

**20. Visual Authority outcome.** `src/components/matches/match-format-override-controls.tsx` and the new `match-format-override-controls-injection.ts` live directly under `src/components/matches/`, outside the gate's configured `src/components/touchline/`, `src/components/matches/match-detail/`, `src/components/matches/match-insights/`, and UI Lab prefixes (`scripts/visual-authority/classify.mjs`). No UI Lab scenario, candidate manifest, or capture attestation is touched by this PR. The gate's actual recorded result on this PR's final head is reported in the PR description; this record does not self-approve and does not post `/visual-approve`/`/visual-reject`.

**21. Browser-verification status.** `UNVERIFIED` — not run. No authenticated production-route browser session was exercised for this PR.

**22. Separately identified domain defect — disclosed, not fixed here.** Both `getMatchFormatOverrideState()` and `updateMatchFormatOverride()` (`src/lib/matches/match-format-override.ts`) look up the match's live session with `status: "ACTIVE"` only. Once a `LiveMatchSession` transitions to `ENDED` (Live Reporting finishes), both functions report `liveReportingStarted: false` again and allow a fresh match-level override to be written — even though ADR-0146 §1's freeze point says a later change "never reinterprets an already-live or completed match." This re-opens the editor and the mutation for a match whose Live Reporting has already finished. Filed as issue [#907](https://github.com/lagebj/matchboard/issues/907) with a reproduction/regression-test shape; not fixed in this PR since it is a Server Action/domain-authority change, out of this seam's scope (brief §24).

**23. Remaining G2 work items.** Three, all `PENDING`: `CompletedMatchAdvisorPanel`, `EventMatchLineupPanel`, `FollowLiveClient`.

**24. Overall work-item verdict:**

| Dimension | Verdict |
|---|---|
| Typed, atomic injected mode on the real component (no copy) | `PASS` |
| Production callers unmodified; production path unchanged by default | `PASS` (one disclosed try/catch reliability correction, item 8) |
| No production Server Action call in injected mode (spy-verified) | `PASS` |
| Complete-or-inherit contract (save sends complete format, clear sends `null`) | `PASS` |
| Frozen Live Reporting behavior preserved, including stale-async-result protection | `PASS` |
| Match identity change cannot apply a stale mutation result | `PASS` |
| Mutation-result truthfulness (failure/thrown never reads as saved) | `PASS` |
| Server-side authority preserved | `PASS` |
| Existing domain regression tests | `PASS` (unmodified, still green) |
| Component tests | `PASS` (30/30 new, 38/38 including `before-match-overview.test.tsx`, see PR for full-suite results) |
| Authenticated production-route browser verification | `UNVERIFIED` — not run |
| Separately identified domain defect (ADR-0146 `ACTIVE`-only lookup) | Disclosed as issue #907, not fixed here |
| Gate B scenario adoption (`AU-B1`) | Deferred, not started |

| **Overall G2 / `MatchFormatOverrideControls` seam verdict** | **`MERGED`** (verdict content unchanged by the merge-reconciliation below) |

#### Remediation round (same PR, before merge) — same-match state synchronization

**Finding (independent review of PR #908's original HEAD `3e1b721ee2923c01c27baac9bc8759bdcc772560`).** Items 1–24 above are unchanged and still hold. The review found one further real defect: PR #908's `matchId`-change reset correctly handled a *different* match, but when `matchId` stayed the same, the component never reconciled a changed authoritative `matchOverride`/`inheritedFormat` — e.g. a second coach removing a match-specific override while the first coach's page was open kept showing the removed override indefinitely once the parent's props refreshed. This is fixed in this same branch; no new PR was opened.

1. **State ownership, made explicit.** Three distinct kinds of state are now named and kept separate: authoritative server props (`matchOverride`/`inheritedFormat`/`liveReportingStarted`/`frozenFormat`), local editing state (`isEditing`/`current`/`error`/`isPending`), and a new, narrow concept — a locally confirmed mutation result still awaiting the server's props to catch up (`pendingAckRef`, below). None of these were conflated into one state variable.

2. **Structural format comparison.** A new `sameFormat(a, b)` helper (`match-format-override-controls.tsx`) compares the three fields by value, never by object identity — `JSON.stringify` and a generic deep-equality utility were both deliberately avoided per the brief.

3. **External `matchOverride` updates, reconciled for the same match.** A render-phase block (same "adjust state during render" idiom the existing `matchId`-change reset already used) compares the current `matchOverride` prop against `observedMatchOverrideRef` (the last value reconciled against) using `sameFormat`. A genuinely changed value — replacement, removal (→ `null`), or creation (`null` → a value) — is adopted into `savedOverride`, the committed non-editing display value. An equivalent-but-newly-allocated prop object (same field values, new reference) never reaches this branch at all, so it can never disturb anything, including an open draft.

4. **External `inheritedFormat` updates.** No separate reconciliation state was needed: the read-only display already reads the `inheritedFormat` prop directly every render (never cached), so a changed inherited format is reflected immediately with no code change. The one real gap was the *next* edit's starting draft, which used to be computed once and then held in `current` indefinitely across edit sessions — fixed by recomputing it at the moment the editor opens (see item 6, "Edit"/"Cancel" below), not by adding a second inherited-format cache.

5. **Active unsaved edits, protected.** The reconciliation block in item 3 only ever updates `savedOverride`; it never touches `current` (the open draft). Combined with the structural (not identity) comparison in item 2, this means: an equivalent-object rerender never resets a draft (regression `R5`), and a genuine external change while editing leaves the open draft alone until the coach explicitly saves or cancels (regression `R6`) — exactly the two required-and-distinct cases the brief names in its §7.

6. **`Edit`/`Cancel` now reseed the draft from current values.** Two small handlers, `openEditor()` and `closeEditorWithoutSaving()`, replace the inline `setIsEditing(true)`/`setIsEditing(false)` calls on those two buttons. Both recompute `current` via `draftFor(savedOverride, inheritedFormat)` using the *latest* reconciled override and the *latest* inherited-format prop — so the next edit (after either an external update or a cancel) always starts from current committed values, never an abandoned or stale draft (regressions `R4`/`R7`/`R16`). `Cancel` additionally clears any transient editing error. No confirmation dialog was added; the existing button, styling, and placement are unchanged.

7. **Successful local mutations protected from server-prop lag — the central case.** A new `PendingAck = { matchId, previousServerOverride, expectedOverride }`, held in `pendingAckRef`, is recorded by `handleSave()` immediately after a successful result (both the real save and the real clear — `expectedOverride` is `null` for a clear, read via its own presence, never a truthiness check on the format). While a pending ack exists for the current match, the reconciliation block in item 3 branches three ways when the prop changes:
   - the prop now matches `expectedOverride` → the server has caught up; acknowledge (clear the ack) and adopt it (a no-op on `savedOverride`, which already shows it);
   - the prop still matches `previousServerOverride` (the known pre-mutation value) → the parent simply hasn't refreshed yet; keep showing the locally confirmed result, do not revert;
   - neither → a genuinely different authoritative value arrived while the local result was unacknowledged. Documented limitation (brief §8's own required disclosure): without a server revision/timestamp on this contract, this case cannot be told apart with certainty from "the server is still relaying an even older intermediate state." The chosen, documented policy is to never silently discard a newer-looking authoritative value — it is adopted, and the stale local acknowledgement is dropped. No database revision, polling, or new concurrency protocol was added; the Server Action's own validation remains the actual persistence authority.

8. **Cancel behavior, corrected.** Previously `Cancel` only closed the editor, leaving the just-abandoned draft in `current` for the next `Edit` click to show. `closeEditorWithoutSaving()` (item 6) now also resets the draft and clears the error, so the next `Edit` always starts clean.

9. **Match identity and frozen-state safety, retained and extended.** The existing `matchId`-change reset now also clears `observedMatchOverrideRef` and `pendingAckRef` (a pending ack belongs to the match it was issued for, never a different one). The existing frozen-snapshot precedence (the `liveReportingStarted` early-return, and `frozenRef`'s guard on `handleSave`'s continuation) is unchanged and untouched by any of the above — a pending ack can exist in memory while frozen, but it is never read for display, since the frozen branch returns before `savedOverride` is ever rendered.

10. **No new mutation path.** Reconciliation only ever calls `setSavedOverride`; it never calls `runUpdate()`, the production Server Action, or the injected handler. The component still performs exactly one logical mutation (save: complete format; clear: `null`), in both modes.

11. **Injection-documentation wording correction (brief §14).** `match-format-override-controls-injection.ts`'s header comment previously said "the production Server Action is never imported or called" in injected mode — inaccurate, since the component has (and keeps) a static top-level import of `updateMatchFormatOverrideAction` regardless of mode. Corrected to the accurate, narrower guarantee: injected mode never *invokes* the production Server Action. No dynamic import was introduced solely to make the old wording literally true, per the brief's explicit instruction not to.

12. **Regression tests added.** Both component test files gained a new describe block:
    - `match-format-override-controls.test.tsx` — "same-match state reconciliation (Gate G G2 remediation)", 14 cases: `R1`–`R13` and `R16` (R8 and R15 are combined into one case, asserting both the no-revert behavior and that the prop-only rerender never calls the Server Action again).
    - `match-format-override-controls-injected.test.tsx` — "same-match state reconciliation, injected mode (Gate G G2 remediation)", 6 cases mirroring `R1`/`R6`/`R8`/`R9`/`R12` in injected mode plus a dedicated `R14` case, every one asserting the injected handler and `updateMatchFormatOverrideAction` are both never called by reconciliation itself.
    - Full local run: `npx vitest run --config vitest.config.components.ts` against `match-format-override-controls.test.tsx` (25/25), `match-format-override-controls-injected.test.tsx` (25/25), `before-match-overview.test.tsx` (8/8) — 58/58 passing. The pre-remediation 38/38 are a strict subset, unmodified.

13. **Existing domain regression tests, still untouched and green.** `match-format-override.test.ts`, `match-format.test.ts`, `format-snapshot.test.ts` — no change to any of `src/app/(app)/matches/actions.ts`, `src/lib/matches/match-format-override.ts`, `src/lib/live-match/match-format.ts` in this remediation round either.

14. **Version.** Not incremented again — this remediation is within the same logical PR/change set that already bumped `0.169.34 → 0.169.35`.

15. **Final CI, Security, and Visual Authority results; final HEAD SHA.** Recorded in the PR description against this remediation round's actual final HEAD, not asserted here in advance.

**Remediation verdict:**

| Dimension | Verdict |
|---|---|
| Same-match external override replacement/removal/creation reconciled | `PASS` (R1–R3) |
| Inherited-format change reflected in display and next-edit default | `PASS` (R4) |
| Equivalent-object rerender never resets an open draft | `PASS` (R5) |
| Genuine external change while editing preserves the open draft | `PASS` (R6) |
| Cancel discards the draft and reseeds from current committed values | `PASS` (R7) |
| Successful local save/clear not reverted by stale server props | `PASS` (R8, R10) |
| Server acknowledgement resumes normal sync; later external change adopted | `PASS` (R9) |
| A concurrent external change while unacknowledged is adopted, not discarded | `PASS` (R11), with the absent-revision-metadata limitation explicitly documented |
| Match identity protection, frozen-state precedence | `PASS`, retained (R12, R13) |
| Reconciliation never triggers a mutation, in either mode | `PASS` (R14, R15) |
| Editing after reconciliation submits the current, not stale, draft | `PASS` (R16) |
| Injection-documentation wording corrected | `PASS` |
| Component tests | `PASS` (58/58, see PR for full-suite results) |

| **Overall G2 / `MatchFormatOverrideControls` seam verdict, after remediation** | **`MERGED`** — PR #908 @ `21f283853462ec31c0dabbfce0e19dbd05bc533d`, merged 2026-12-15 (verdict content unchanged by this merge-reconciliation; AU-B1/Slice G2 still not ready/complete) |

### G2 / `CompletedMatchAdvisorPanel` — injection seam

**Status:** `IMPLEMENTED_AWAITING_REVIEW` — PR [#910](https://github.com/lagebj/matchboard/pull/910), not yet merged.
`AU-B1` and Slice G2 remain **not** ready/complete — two of the seven G2 work items are still
`PENDING`: `EventMatchLineupPanel`, `FollowLiveClient`.

**1. Exact implementation scope.** Only the `CompletedMatchAdvisorPanel` seam. Like
`MatchFormatOverrideControls`, this component already receives its complete read-side state as a
prop (`viewModel: Extract<CompletedMatchAdvisorViewModel, { status: "fresh" | "stale" }>`,
server-built by `getCompletedMatchAdvisorViewModel()`) — it never self-fetches, so there is no
initial-data/read contract to add, only the three mutation operations it performs. Not in scope
and not done: the other two G2 components (`EventMatchLineupPanel`, `FollowLiveClient`), `AU-B1`
adoption, any Gate B UI Lab scenario (`b03-completed-sparse`/`b04-completed-rich` untouched, no
`candidate_manifest.json`/`capture-attestation.json` change), the AI Advisor domain model,
review-generation, insight ranking/grouping, freshness rules, or the development-thread
persistence model.

**2. Existing production data and action ownership (unchanged).** Production caller chain:
`src/app/(app)/o/[orgSlug]/matches/[matchId]/page.tsx` calls
`getCompletedMatchAdvisorViewModel({ organisationId, matchId })` only for the AFTER-match surface,
and the result passes through `MatchDetailShell` → `AfterMatchOverview`
(`src/components/matches/match-detail/after-match-overview.tsx`, **not modified**) into
`CompletedMatchAdvisorPanel` only for `fresh`/`stale` view models; `reviewing`/`unavailable`/`null`
stay handled by the parent's existing presentation branches, also unmodified. The view-model
builder (`src/lib/ai/presentation/completed-match-advisor.ts`) is untouched — it remains the sole
authority for AI capability gating, freshness, evidence-source labelling, insight grouping, and
clarification/suggestion projection. Mutations: `answerAiInsightClarificationAction`,
`confirmAiDevelopmentSuggestionAction`, `dismissAiInsightAction`
(`src/app/(app)/o/[orgSlug]/matches/[matchId]/ai-insight-actions.ts`), none of which were changed.

**3. Why no read-side injection is needed.** Unlike `MatchTacticsPanel`/`PlannedPlayingTimePanel`,
the panel has never self-fetched anything — the server resolves and prepares the complete
`viewModel` before the panel renders, in both modes. The seam therefore only replaces the three
mutation operations.

**4. Typed, atomic injection contract**
(`src/components/ai/completed-match-advisor-panel-injection.ts`):
`CompletedMatchAdvisorInjection = { orgSlug: string; actions: CompletedMatchAdvisorActions }`,
where `CompletedMatchAdvisorActions` mirrors the three production Server Actions one-for-one (same
parameters, same `AiInsightActionResult` result shape, reused via `typeof`, never reinvented). No
`Partial<...>` anywhere in the shape; a compile-time exhaustiveness check keeps the runtime key
list (`ACTION_KEYS`) from falling behind the type, matching the `MatchFormatOverrideControls`/
`CoachingIntentSelector` pattern.

**5. Runtime completeness validation.** `assertCompletedMatchAdvisorInjection()` fails closed
before any interactive card can execute a mutation, naming every missing handler and rejecting a
missing or empty `orgSlug` — the fixture execution context is validated with the same rigor as the
handlers, never implicitly trusted. It is invoked at the top of `CompletedMatchAdvisorPanel`
itself (before branching into either mode's content), so an incomplete or invalid injection throws
during render rather than later at the moment a handler would have been missing.

**6. Production/injected mode selection and stability.** The mode (`injectedAtMount`) is decided
once via `useState` at the top of `CompletedMatchAdvisorPanel` and re-compared every render; adding
or removing `injection` on a mounted instance throws rather than silently switching mutation
sources (the same pattern as every prior G2 seam). The injected handlers are read through a ref
updated after each commit, so a caller passing a new-but-equivalent `injection` object on every
render changes neither the mode nor the mutation source, and triggers no mutation, state reset, or
render loop.

**7. Organisation-context handling (brief §8 — new for this seam).** The component is split into
three small pieces: `CompletedMatchAdvisorPanel` (the mode dispatcher — no hooks beyond the mode
`useState`), `ProductionCompletedMatchAdvisorPanel` (calls `useOrgSlug()` unconditionally — only
ever rendered in production mode), and `InjectedCompletedMatchAdvisorPanel` (never calls
`useOrgSlug()` — only ever rendered in injected mode). Both wrappers render the same
`CompletedMatchAdvisorPanelContent` and the same nested `ClarifyCard`/`DevelopmentSuggestionCard`
— there is exactly one copy of the presentation JSX. No React hook is called conditionally within
one component body; the hook that requires a real organisation context is isolated to the
component that is only ever mounted in production mode. This lets a UI Lab fixture mount the real
panel in injected mode with no `OrgSlugProvider` at all (proved by `I1` in the injected test file).

**8. Clarification semantics, preserved.** `ClarifyCard` still supports a predefined-option choice,
free text, or both, submitting `{ selectedOption: selectedOption ?? undefined, answerText:
answerText.trim() || undefined }` to whichever `answerClarification` handler the current mode
selected, with the same `orgSlug`/`clarification.insightId` argument order as before. Only a
`{ success: true }` result moves the card into its answered state; a returned failure or a thrown
exception (now wrapped in `try`/`catch` — see item 11) preserves the card and its input and shows
the error. Injected mode never falls back to the production action on any outcome.

**9. Development-suggestion confirmation semantics, preserved.** "Confirm as development
observation" still routes exclusively through the mode-selected `confirmDevelopmentSuggestion`
handler with the same `orgSlug`/`suggestion.insightId` arguments. The card hides only after a
`{ success: true }` result; a failure or thrown exception preserves the card, shows the error, and
allows another attempt. The seam performs no canonical write itself in either mode — in production
the real Server Action still owns `createThread()`/`addObservation()`; in injected mode the
fixture handler may simulate an outcome but creates nothing real. This preserves ADR-0152's
"confirmation is the only path to canonical development evidence" invariant in both modes.

**10. Dismissal semantics, preserved.** "Dismiss" routes exclusively through the mode-selected
`dismissInsight` handler with the same arguments; a successful result hides the card, a failure or
thrown exception preserves it and shows the error. Dismissal never creates development evidence in
either mode — the distinction between "dismissed" and "confirmed" stays exactly where the
production Server Actions draw it.

**11. Thrown/rejected handler handling — new, same-branch reliability correction.** The original
component had no `try`/`catch` around any of its three `await` calls; a thrown/rejected action
would have surfaced as an unhandled rejection inside the `useTransition` callback rather than a
card-level error. All three card handlers (`ClarifyCard`'s submit, and
`DevelopmentSuggestionCard`'s confirm and dismiss) now wrap their call in `try`/`catch` and render
the caught error through the existing inline error presentation — identical in both modes, and
exercised by `P13`/`P13b`/`P13c` (production) and `I7`/`I10`/`I13` (injected). No production
Server Action actually throws today, so this is a disclosed hardening with no currently-observable
production behavior change — the same category of fix `MatchFormatOverrideControls` made for its
one mutation (`GATE_G_STATUS.md`'s item 8 for that seam).

**12. Card identity correction (brief §16 — the one narrow correctness fix).** The clarification
card was rendered unconditionally (`{viewModel.clarification && <ClarifyCard ... />}`) with no
`key`, so a new clarification replacing an answered one at the same tree position would have
inherited the previous card's local `answered`/`selectedOption`/`answerText`/`error` state and
silently stayed hidden. `ClarifyCard` is now rendered with `key={viewModel.clarification.insightId}`
— the same "key resets local state on identity change" idiom React already uses for a single
conditionally-rendered child, not only for list items. `DevelopmentSuggestionCard` was already
correctly keyed by `suggestion.insightId` and is unchanged. Regression-tested by `I22` (new
clarification identity) and `I23` (new suggestion identity after a completed action on the
previous one).

**13. Multiple-card independence, preserved.** Each `DevelopmentSuggestionCard` instance keeps its
own `isPending`/`outcome`/`error` state; an action on one suggestion never touches another's state,
in either mode (`P14`, `I14`).

**14. No-production-action evidence.** Both new test files mock all three
`ai-insight-actions.ts` exports; the injected test file's mocks throw if called, and every
injected-mode test case implicitly or explicitly asserts they are never invoked (`expectNoProductionCalls()`
helper, called in every test that exercises a mutation path, a fail-closed path, or a mode-switch
rejection).

**15. Production-mode tests
(`src/components/ai/__tests__/completed-match-advisor-panel.test.tsx`).** 17 cases: fresh review
rendering with no mutation during render (P1), stale-review warning (P2), five-insight default
(P3), Show all (P4), evidence labels (P5), no clarification/suggestion card when absent (P6),
successful clarification with exact arguments (P7), failed clarification preserves the card (P8),
successful suggestion confirmation hides only that card (P9), failed confirmation preserves the
card (P10), successful dismissal (P11), failed dismissal preserves the card (P12), thrown
clarification/confirmation/dismissal each produce a controlled error (P13/P13b/P13c), per-card
pending-state isolation (P14), plus a combined selected-option-and-free-text payload case.

**16. Injected-mode tests
(`src/components/ai/__tests__/completed-match-advisor-panel-injected.test.tsx`).** 26 cases
(I1-I26 per the brief): standalone rendering with no `OrgSlugProvider` (I1), no mutation on mount
or rerender (I2), successful/free-text/combined clarification argument shapes (I3-I5), failed and
thrown clarification (I6-I7), successful/failed/thrown confirmation (I8-I10), successful/failed/
thrown dismissal (I11-I13), multiple-suggestion independence (I14), fail-closed on each of the
three missing handlers (I15-I17), an invalid empty fixture `orgSlug` (I18), both mode-switch
rejections — injected→production and production→injected (I19-I20, each asserted through a
`CaptureError` boundary that wraps *both* the initial render and the rerender, so the DOM tree
shape — and therefore the panel's own component identity and local mode state — is unchanged
across the transition, the same requirement the `MatchFormatOverrideControls`/`CoachingIntentSelector`
suites already satisfy), a newly-allocated-but-equivalent injection object triggering no reset
(I21), new clarification/suggestion identity getting fresh state (I22-I23), a pending mutation
surviving an equivalent-injection rerender without duplicating the call (I24), full presentation
parity with production (I25), and no mutation on an injected suggestion until the coach explicitly
acts (I26).

**17. Existing view-model and Server Action tests, untouched and still green.**
`completed-match-advisor.test.ts` and `ai-insight-actions.test.ts` were not modified and still
pass unmodified (19 tests between the two, run against the real test database).

**18. Match Details compatibility.** `after-match-overview.tsx` and `match-detail-shell.tsx` are
unmodified; their existing tests (which already mock the whole `completed-match-advisor-panel`
module) pass unmodified.

**19. Server-side authority and security preservation.** Authentication, tenant scope, match-group
access, persisted insight lookup, insight-state transitions, the canonical
`createThread()`/`addObservation()` write, and security audit logging all remain exactly where
they were — in the three Server Actions and the domain services they call. Client-side injection
is not an authorization mechanism; the injected `orgSlug` is a fixture execution context only and
is never passed to a real Server Action, since injected mode never invokes one.

**20. Visual Authority outcome.** `src/components/ai/completed-match-advisor-panel.tsx`,
`completed-match-advisor-panel-injection.ts`, and their new test files live under
`src/components/ai/`, outside the gate's configured applicability prefixes
(`src/app/dev/ui-lab/`, `src/components/touchline/`, `src/components/matches/match-detail/`,
`src/components/matches/match-insights/` — `scripts/visual-authority/classify.mjs`). No UI Lab
scenario, candidate manifest, or capture attestation is touched by this PR. The gate's actual
recorded result on this PR's final head is reported in the PR description; this record does not
self-approve and does not post `/visual-approve`/`/visual-reject`.

**21. Browser-verification status.** `UNVERIFIED` — not run. No authenticated production-route
browser session was exercised for this PR.

**22. Defects found and separately tracked.** None beyond the disclosed, same-branch corrections in
items 11-12 above (both are corrections to this component's own pre-existing behavior, not new
defects introduced by this seam, and both are fixed in this same branch — not filed as separate
issues).

**23. Remaining G2 work items.** Two, both `PENDING`: `EventMatchLineupPanel`, `FollowLiveClient`.

**24. Overall work-item verdict:**

| Dimension | Verdict |
|---|---|
| Typed, atomic injected mode on the real component (no copy) | `PASS` |
| All three mutation handlers mandatory in injected mode; missing handler fails closed | `PASS` |
| Invalid/empty fixture `orgSlug` fails closed | `PASS` |
| Production callers unmodified; production path unchanged by default except disclosed try/catch hardening | `PASS` (item 11) |
| No production Server Action call in injected mode (spy-verified) | `PASS` |
| Injected mode mounts without a real `OrgSlugProvider` | `PASS` (I1) |
| Execution mode cannot silently switch after mount | `PASS` (I19, I20) |
| Server-owned view model unchanged; no new read/AI-generation operation | `PASS` |
| Five-insight default, Show all, evidence labels, fresh/stale presentation unchanged in both modes | `PASS` (P1-P6, I25) |
| Clarification payload shape preserved | `PASS` (P7, I3-I5) |
| Development-suggestion confirmation requires explicit coach action; no automatic canonical promotion | `PASS` (I26) |
| Dismissal never creates canonical evidence | `PASS` |
| Failed/thrown actions preserve the relevant card in both modes | `PASS` (P8/P10/P12/P13*, I6/I9/I12/I7/I10/I13) |
| Multiple suggestions retain independent state | `PASS` (P14, I14) |
| New clarification/suggestion identity cannot inherit prior local state | `PASS` (I22, I23) — fixed defect, item 12 |
| Pending controls cannot submit duplicate mutations | `PASS` (I24) |
| Server-side authority preserved | `PASS` |
| Existing view-model/Server Action/Match Details tests | `PASS` (unmodified, still green) |
| Component tests | `PASS` (43/43 new — 17 production + 26 injected — see PR for full-suite results) |
| Authenticated production-route browser verification | `UNVERIFIED` — not run |
| Gate B scenario adoption (`AU-B1`) | Deferred, not started |

| **Overall G2 / `CompletedMatchAdvisorPanel` seam verdict** | **`IMPLEMENTED_AWAITING_REVIEW`** — PR [#910](https://github.com/lagebj/matchboard/pull/910), not yet merged (verdict content unchanged by the remediation round below) |

#### Remediation round (same PR, before merge) — owner review findings

**Findings (owner review of PR #910's original HEAD `feacc0356a0bc5db0003280ef7f0e1e37bda9430`).** Items
1-24 above are unchanged and still hold. The owner found three targeted findings, scoped strictly
to this work item (no Slice G2 expansion); all three are fixed in this same branch, no new PR
opened.

1. **Finding 1 — `I21` asserted button text, not real selection state.** The original `I21` ("a
   newly allocated but equivalent injection object on rerender triggers no mutation or state
   reset") only checked `toHaveTextContent("Yes")` on the clarification option button, which is
   trivially true regardless of whether that option is actually selected. Fixed two ways: (a) the
   clarification option buttons in `completed-match-advisor-panel.tsx` now carry a real
   `aria-pressed={selectedOption === option}` attribute — the same toggle-button convention already
   used elsewhere in this codebase (`debrief-steps-ui.tsx`, `round-board.tsx`, several Touchline
   pitch components), not a test-only hack; (b) `I21` now asserts `getByRole("button", { name:
   "Yes", pressed: true })` and `getByRole("button", { name: "No", pressed: false })` both before
   and after the rerender, plus that the free-text draft (`"a partial note"`) survives the swap,
   plus the existing no-mutation assertion.

2. **Finding 2 — `assertCompletedMatchAdvisorInjection()` did not reject malformed root/`actions`
   values or whitespace-only `orgSlug`, and its messages were not fully descriptive.** Before this
   round: a `null` or array `injection` would have thrown an unrelated `TypeError` on property
   access instead of a controlled, fail-closed error; a non-object `actions` (e.g. an array) fell
   through to the same generic `missingFunctions()` path as a fully-absent one; a whitespace-only
   `orgSlug` (e.g. `"   "`) passed the `.length === 0` check and was accepted. Fixed:
   - A new `isPlainObject()` guard rejects the root `injection` up front when it is `null`, an
     array, or any other non-object value, with a message naming what was actually received
     (`describeReceived()`: `"null"`, `"an array"`, `"an object"`, or `"a <typeof>"`).
   - `actions` is validated with the same `isPlainObject()` guard before `missingFunctions()` runs,
     so an array or other non-object `actions` is now named explicitly
     (`"actions (must be a plain object with the three handler functions, received an array)"`)
     rather than silently falling through to "every key missing."
   - `orgSlug` validation now checks `typeof` first (non-string gets its own descriptive message,
     e.g. `"orgSlug (must be a string, received a number)"`), then `.trim().length === 0`
     (whitespace-only gets `"orgSlug (must not be empty or whitespace-only)"`, distinct from the
     empty-string message).
   - Each missing-handler message now also names what was received in its place (e.g.
     `"actions.dismissInsight (must be a function, received a string)"`), not just that it was
     missing.
   - No behavior changed for any previously-valid injection; fail-closed, never-fall-back-to-
     production semantics are unchanged (regression-tested by `I15`-`I18`, still green, plus the
     new cases below).
   - New regression tests in `completed-match-advisor-panel-injected.test.tsx`: `I21b` (`null`
     injection), `I21c` (array injection), `I21d` (array `actions`), `I21e` (non-function handler
     value, wrong type), `I21f` (whitespace-only `orgSlug`), `I21g` (non-string `orgSlug` with a
     descriptive message) — each asserts the exact descriptive message and that no production
     Server Action is ever called.

3. **Finding 3 — no test proved a handler-identity swap mid-mount routes to the new handler and
   leaves unrelated state alone.** `I21` already proved a *new-but-equivalent* injection object
   triggers no mutation; it did not prove that *replacing one handler's identity* (not just the
   object wrapping it) actually takes effect for the next mutation, nor that an unrelated card's
   already-established state (its own pending/outcome/error) survives that swap untouched. New
   test `I21h`: mounts with `confirmDevelopmentSuggestion` spy A; first drives Suggestion B's card
   into a failed/error state; then rerenders (no remount) with a new injection object whose
   `confirmDevelopmentSuggestion` is spy B instead; triggers Suggestion A's confirm action; asserts
   spy B (not spy A) receives the call, and that Suggestion B's pre-existing error state is
   unchanged both immediately after the handler swap and after Suggestion A's own action resolves.
   This is possible precisely because handlers are read through a ref updated after each commit
   (item 6 above) — the ref always points at the latest injection's handlers, so a handler-identity
   change takes effect for the *next* interaction without disturbing any card's existing local
   state or firing anything on its own.

4. **No new Gate G scope.** All three findings are narrow corrections to this PR's own
   not-yet-merged implementation and tests — no production Server Action, the AI Advisor domain
   model, or any read-side operation was touched; no other G2 work item (#1-4 merged, #6-7 pending)
   was touched; mode stability and the canonical-evidence-protection invariant (item 20 above) are
   unchanged and re-verified by the existing `I19`/`I20`/`I26` cases, still green.

5. **Tests after remediation.** `completed-match-advisor-panel.test.tsx`: unchanged, 17/17 still
   green. `completed-match-advisor-panel-injected.test.tsx`: 33 cases (the original 26 plus `I21b`-
   `I21g`, six new validation-rejection cases, plus `I21h`, the handler-replacement case) — **50/50
   passing**, run via `npx vitest run --config vitest.config.components.ts`. Full local re-run after
   this round: full node suite (`vitest run`, same pre-existing-on-`main` exclusion as before)
   655/655 files, 7464 passed + 1 skipped; full component suite 237/237 files, **1700/1700
   passing**; `npm run lint` clean (same 3 pre-existing unrelated warnings); `npx tsc --noEmit`
   clean; `npm run validate -- --fast` 13/13 steps passed.

6. **Version.** Not incremented again — this remediation is within the same logical PR/change set
   that already bumped `0.169.35 → 0.169.36`.

7. **Final CI result and HEAD SHA.** Recorded in the PR description against this remediation
   round's actual final HEAD, not asserted here in advance.

**Remediation verdict:**

| Dimension | Verdict |
|---|---|
| `I21` asserts real selection/input state, not just button text | `PASS` (finding 1) |
| Clarification option buttons expose real, accessible selection state (`aria-pressed`) | `PASS` (finding 1) |
| Malformed root `injection` (`null`, array) fails closed with a descriptive message | `PASS` (finding 2, `I21b`/`I21c`) |
| Malformed `actions` (non-object, e.g. array) fails closed with a descriptive message | `PASS` (finding 2, `I21d`) |
| A non-function handler value fails closed, naming the received type | `PASS` (finding 2, `I21e`) |
| Whitespace-only `orgSlug` fails closed, distinct from the empty-string case | `PASS` (finding 2, `I21f`) |
| Non-string `orgSlug` fails closed with a descriptive message | `PASS` (finding 2, `I21g`) |
| No fallback to a production Server Action in any new rejection case | `PASS` (finding 2) |
| A handler-identity swap mid-mount routes the next mutation to the new handler, not the old one | `PASS` (finding 3, `I21h`) |
| An unrelated card's existing local state survives a handler swap untouched | `PASS` (finding 3, `I21h`) |
| No new Gate G scope; other G2 work items untouched | `PASS` |
| Component tests | `PASS` (50/50, see PR for full-suite results) |

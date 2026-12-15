# Production Contracts

One contract per adoption unit from `PRODUCTION_ADOPTION_MATRIX.md`. Each contract is written so a
Gate G agent can implement against it without inventing domain semantics or business decisions.
Where a unit depends on an open decision, its contract says so explicitly and stops short of
prescribing the undecided part — see `DECISION_REGISTER.md` (`DR-n`) and `DEPENDENCY_GRAPH.md`.

Design-reference approval (per `DESIGN_AUTHORITY_REGISTER.md`) is cited per unit but is **never**
by itself authorization to implement — a `POLICY_DECISION_REQUIRED` or `APPROVAL_REQUIRED` unit
stays conditional regardless of how approved its visual design is.

---

## Gate A

### `AU-A1` — Match identity/lifecycle presentation (A01, A02)

- **Target:** Touchline shell / Today match card; Match Details header.
- **Owners:** `src/components/touchline/match/operational-match-card.tsx`, `touchline-widget.tsx`, `match-score-header.tsx`, `src/lib/matches/match-presentation.ts`.
- **Design authority:** `GOLDEN_PUBLISHED` (release `gate-a-golden-2026-10-16`).
- **Current state:** Fully conformant — the candidate is a read-only recomposition of shipped, unmodified components over real data.
- **Target behavior:** no change to current production behavior. A02 doesn't yet demonstrate the `cancelled` lifecycle state.
- **Domain contract:** unchanged — `MatchLifecycleStatus`, existing match-presentation helpers.
- **Classification:** `ALREADY_CONFORMANT`.
- **Acceptance criteria:** add a `cancelled`-state fixture/test to close the one disclosed gap; no production code change required otherwise.

### `AU-A2` — Round Board / Today decision anatomy (A03-S1..S4)

- **Target:** Round Board / Today decision card (situation / action / consequence / reason).
- **Owners (existing, real):** `src/lib/selection/planning-boundary.ts` (`isMatchPlanningEditable`, `isPlanningBoundaryClosed`).
- **Design authority:** `GOLDEN_PUBLISHED`.
- **Current state:** domain logic is correct and real; no production component renders this exact situation/action/consequence/reason anatomy today.
- **Target behavior:** for a given planning-boundary state, show what the coach can do, what happens if they do it, and why (or why not) — using real `isPlanningBoundaryClosed()` output, never a re-derived copy.
- **Domain contract:** read-only; source of truth is `planning-boundary.ts`. No new server action.
- **Classification:** `PRESENTATION_ADOPTION`.
- **Acceptance criteria:** component consumes `isPlanningBoundaryClosed()`'s real return shape directly; all 4 states render from real fixtures/integration data, not restated copy; no duplicated boundary logic in the component.

### `AU-A3` — Evidence grammar / source inspection (A04-S1..S6)

- **Target:** Player Detail / Match Details evidence surfaces.
- **Owners (existing, real):** the production evidence engine and match-report read paths (per Gate A reconciliation).
- **Design authority:** `GOLDEN_PUBLISHED`.
- **Current state:** reuses the real evidence engine and match reports read-only; correct for 5 of 6 sub-scenarios.
- **Target behavior:** A04-S4 ("CONFLICT" — two sources disagree) is now governed by `DR-9`/ADR-0170 (2026-12-07): display the contradiction with provenance for each source, never fabricate a consensus value.
- **Domain contract:** `DR-9`/ADR-0170 for S4 only; S1/S2/S3/S5/S6 need no decision at all. The presentation itself (authoritative-fact / supporting / contradicting / unresolved-conflict vocabulary) has not been built yet.
- **Classification:** `PRESENTATION_ADOPTION` (S1/S2/S3/S5/S6) + `POLICY_DECISION_REQUIRED` (S4 — decision recorded, implementation pending).
- **Acceptance criteria:** S1/S2/S3/S5/S6 adopt directly; S4 implements ADR-0170's unresolved-conflict presentation exactly (both sources shown with provenance, no fabricated single value).

### `AU-A4` — Position visualization refactor (A06)

- **Target:** Player Detail `TouchlinePositionMap`.
- **Owners:** `src/components/touchline/pitch/touchline-position-map.tsx`, `src/domain/positions/grid.ts`.
- **Design authority:** `GOLDEN_PUBLISHED`.
- **Current state:** shipped component currently renders a perspective/tactical projection; approved design is a flat 3×6 profile projection.
- **Target behavior:** when shown on Player Detail (not Match Details/Lineup), render the flat profile projection instead of the tactical one — the component needs a rendering-mode prop, not new domain data.
- **Domain contract:** unchanged; `grid.ts` already has the data this needs.
- **Classification:** `PRESENTATION_REFACTOR`.
- **Acceptance criteria:** `TouchlinePositionMap` accepts a mode prop distinguishing tactical vs. profile projection; Match Details/Lineup usage is visually unaffected; Player Detail usage matches the approved A06 design; one component, two render modes — not a second component.

### `AU-A5` — Player position editor vocabulary (A12)

- **Target:** `PlayerEditorForm` position picker.
- **Owners:** `src/lib/player-form-options.ts`, `src/components/players/player-editor-form.tsx`.
- **Design authority:** `GOLDEN_PUBLISHED`.
- **Current state:** still exposes the full 24-code `CANONICAL_TACTICAL_POSITIONS` vocabulary (ADR-0154); approved design is a 14-role primary/secondary/tertiary picker.
- **Target behavior:** coach picks primary/secondary/tertiary from the 14-role vocabulary, not 24 exact codes.
- **Domain contract:** `Player.primaryPosition` et al. currently store 24-code values for existing rows — a migration/compatibility-projection plan is required before the form can switch (ADR-0154 §already defines a 24→12/14 compatibility projection; confirm it covers every stored value before relying on it).
- **Classification:** `PRESENTATION_REFACTOR` + `POLICY_DECISION_REQUIRED`.
- **Acceptance criteria:** not started until the existing-data migration/compatibility plan is confirmed against every currently-stored 24-code value (not just new writes); form change and data-compatibility change ship together, never form-first.

### `AU-A6a` — Lineup editing core flow (A07-S1..S3, S5, S6)

- **Target:** Match Details lineup editor.
- **Owners:** `src/app/(app)/matches/lineup-actions.ts` (`assignPlayerToSlot`), gated by `requirePlanningEditable`.
- **Design authority:** `INVALID_OR_STALE` (was `GOLDEN_PUBLISHED`; stale since 2026-10-16, see `DESIGN_AUTHORITY_REGISTER.md`) — **needs a fresh `/visual-approve` before any Gate G slice treats it as approved**.
- **Current state:** real assign/reserve/save action already exists and is correct.
- **Target behavior:** adopt the approved assign/reserve/save presentation over the real action.
- **Domain contract:** `requirePlanningEditable`, `assignPlayerToSlot`; no schema change needed for this part.
- **Classification:** `PRESENTATION_ADOPTION`.
- **Acceptance criteria:** re-approval obtained first (design-authority prerequisite, not a code gate); UI calls the real action directly; no parallel assignment logic in the component.

### `AU-A6b` — Lineup concurrency conflict detection (A07-S4)

- **Target:** same lineup editor, "CONFLICT" state.
- **Design authority:** `INVALID_OR_STALE`, same note as `AU-A6a`.
- **Current state:** illustrative only — `MatchLineupAssignment` has no revision/version/fingerprint field (`prisma/schema.prisma`, independently confirmed).
- **Target behavior:** detect and surface a genuine concurrent-edit conflict, not simulate one.
- **Domain contract:** `DR-1`/ADR-0163 (Selection/MatchLineup stay distinct, consistency contract) and `DR-3`/ADR-0165 (concurrency) are both **decided** — implementation is sequenced as Slice G8 then Slice G9 in `DEPENDENCY_GRAPH.md`: do not add a revision field to `MatchLineupAssignment` until Slice G8's consistency-contract enforcement lands, or the field may land ahead of the model it depends on.
- **Classification:** `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED` (decision recorded; implementation pending).
- **Acceptance criteria:** not started until Slices G8 and G9 land; once they do, this slice adds the concurrency field to the model ADR-0163 names canonical and wires real conflict detection, with its own acceptance criteria defined at that time.

### `AU-A7a` — Match-day quick-add (A09-S6)

- **Target:** Today quick-add.
- **Owners:** `addLeagueMatchHelperAction`, `assertLeagueMatchHelperEligible` (ADR-0077).
- **Design authority:** `GOLDEN_PUBLISHED`.
- **Current state:** real, already-shipped action.
- **Classification:** `PRESENTATION_ADOPTION`.
- **Acceptance criteria:** UI calls the real action directly; no duplicated eligibility check.

### `AU-A7b` — Planned-selection quick-add (A09-S1..S5)

- **Target:** Today/Round Board quick-add before a planned RSVP deadline.
- **Design authority:** `GOLDEN_PUBLISHED`.
- **Current state:** no production equivalent at all.
- **Domain contract:** open question — should an automated RSVP-deadline-decline rule exist, or does only manual `PlannedAbsenceReason` remain? Not resolved by this register; a genuinely new product-policy question, not merely an engineering gap (kept separate from `DR`-numbered items because it needs a product, not architecture, decision — flag to the product owner directly).
- **Classification:** `NEW_CAPABILITY`.
- **Acceptance criteria:** not started until the RSVP-deadline-automation question is answered by the product owner.

### `AU-A8` — Assistant Coach presentation/activation parity (A05, A08)

- **Target:** Player Detail Assistant Coach region.
- **Owners:** `src/components/ai/assistant-coach-hypothesis-panel.tsx`, `src/lib/ai/presentation/player-assistant-coach-hypotheses.ts` (`getPlayerAssistantCoachHypotheses()`), `src/app/(app)/o/[orgSlug]/players/[playerId]/assistant-coach-actions.ts`, `src/app/(app)/o/[orgSlug]/players/[playerId]/page.tsx` (lines 378, 466).
- **Design authority:** `GOLDEN_PUBLISHED`.
- **Correction (F881-01, independent review, 2026-12-07):** the original version of this contract
  claimed `AssistantCoachHypothesisPanel` "calls `useOrgSlug()` directly and self-fetches — not
  fixture-injectable" and classified this unit `PRESENTATION_REFACTOR` pending a props-injection
  seam. **That was factually wrong, confirmed by re-reading the component and its production call
  site directly:**
  - `AssistantCoachHypothesisPanel({ hypotheses, actions? })` already takes `hypotheses` as a prop
    (never self-fetched) and an optional `actions` override, added during Gate C W3 remediation
    specifically so a non-production caller (UI Lab) can substitute its own confirm/dismiss
    handlers. `useOrgSlug()` is used only to pass an argument to the *real* Server Action when no
    override is supplied — it is not a self-fetch.
  - Production already mounts this exact component with real data:
    `players/[playerId]/page.tsx:378` calls the real `getPlayerAssistantCoachHypotheses()` loader,
    and line 466 renders `<AssistantCoachHypothesisPanel hypotheses={assistantCoachHypotheses} />`
    with no override — the real actions run directly.
  - `confirmAssistantCoachHypothesisAction()`/`dismissAssistantCoachHypothesisAction()`
    (`assistant-coach-actions.ts`) are real, authenticated, tenant-scoped Server Actions that
    already persist the decision (state → `PROMOTED`/`DISMISSED`; promotion creates a real
    `DevelopmentThread` + observation with provenance preserved).
  - The one real gap the original A05 manifest disclosed (`knownGaps`: "Promote/dismiss are
    simulated locally, not the real server actions — see BLOCKERS.md W4-BLK-10") was true **when
    Gate A W4 was authored**, before the `actions` override existed — it was closed by Gate C W3's
    later production remediation and is stale, not current.
- **Current state:** fully conformant. Real loader → real hypotheses → real panel (with its
  already-existing injection seam) → real, persisting actions, already wired together in
  production exactly as A05/A08 demonstrate.
- **Target behavior:** no change — the approved design is already what production does.
- **Domain contract:** unchanged.
- **Classification:** `ALREADY_CONFORMANT`.
- **Acceptance criteria:** none — adopt directly. (Evidence this finding is closed: direct
  reads of `assistant-coach-hypothesis-panel.tsx`, `assistant-coach-actions.ts`, and
  `players/[playerId]/page.tsx` on 2026-12-07, cited above by line number.)

### `AU-A9` — Structured lineup proposal review (A10-*)

- **Target:** Round Board / Today structured-proposal review.
- **Design authority:** `INVALID_OR_STALE` (stale since 2026-10-16) — needs a fresh `/visual-approve`.
- **Current state:** no structured mutation payload exists anywhere in production; `PlannedMatchAdvisorViewModel` only carries free-text `insights`.
- **Target behavior:** out of scope to define here — this is A10's Gate A-side instance of the same capability Gate E's E08 demonstrates (see `AU-E8`); the two should ship as one capability, not two.
- **Domain contract:** `DR-1`/ADR-0163, `DR-3`/ADR-0165, `DR-4`/ADR-0166 are all **decided** — see `AU-E8` for the full reference pipeline shape to reuse. Implementation sequenced as Slices G8→G9→G10 in `DEPENDENCY_GRAPH.md`.
- **Classification:** `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED` (decision recorded; implementation pending).
- **Acceptance criteria:** not started until Slices G8/G9/G10 land; re-approval of A10 obtained before any implementation PR references it as approved (its design authority is currently `INVALID_OR_STALE`).

### `AU-A10` — Qualitative evidence extraction & guarded profile-change review (A11-*)

- **Target:** Player Detail — primary-position change review step.
- **Owners:** `player-evidence-service.ts`, `qualitative-evidence-extraction-contract.ts`.
- **Design authority:** `GOLDEN_PUBLISHED`.
- **Current state:** `evolvePlayerPositionProfile()` still auto-writes `Player.primaryPosition` with no approval gate (ADR-0139's original behavior). **ADR-0160 (Accepted) already decided** this must become coach-approved — see `DECISION_REGISTER.md`'s "Already decided" table and the reconciliation note in `PRODUCTION_ADOPTION_MATRIX.md`.
- **Target behavior:** evidence that would change a player's primary position produces a pending, coach-reviewable proposal instead of writing immediately; coach approves or rejects; rejection leaves the prior position untouched with the evidence retained for context.
- **Domain contract:** needs a pending-proposal persistence shape. ADR-0160 explicitly leaves open whether to revive the deleted `PlayerProfileSuggestion` schema (ARR-0049) verbatim or design fresh persistence — **this contract does not decide that for you; evaluate both against current schema conventions before implementing** (ADR-0160's own instruction, carried forward here).
- **Classification:** `DOMAIN_INTEGRATION`.
- **Acceptance criteria:** `evolvePlayerPositionProfile()` stops auto-writing primary position and instead creates/updates a pending proposal; a real Server Action lets a coach approve/reject; rejection is non-destructive to evidence; existing automatic attribute-mutation behavior (non-position) is unaffected; tenant/authorization boundary matches other player-mutation actions.

---

## Gate B

### `AU-B1` — Match Details presentation adoption (B01, B01-AFTER, B02, B03, B04)

- **Target:** Match Details (planning / in-progress / completed).
- **Owners:** `src/components/matches/match-detail/*` (`match-identity-card.tsx`, `match-preparation-widget.tsx`), `src/components/touchline/pitch/touchline-planning-pitch.tsx`.
- **Design authority:** `OWNER_APPROVED` (PR #790/#805/#808, PR_COMMENT).
- **Current state:** real, unmodified production components already own this domain. `MatchTacticsPanel`, `PlannedPlayingTimePanel`, `CoachingIntentSelector`, `MatchFormatOverrideControls`, `CompletedMatchAdvisorPanel` are self-fetching/self-mutating and not fixture-injectable, so this wave could not demonstrate them directly.
  - **Later status (Gate G Slice G2, 2026-12-15):** `MatchTacticsPanel`'s typed, atomic `injection` seam (including its nested `AbsenceControl`/`AddPlayerDialog`/`FormationLibraryDrawer`) has **merged** — PR #903 @ `ce81448b14402f24e67307a68fa97b9c09ad7109`. `PlannedPlayingTimePanel`'s typed, atomic `injection` seam (a single read function plus a mount-time initial-data seed — this panel has no mutations) has also **merged** — PR #904 @ `99850924591d33822270eca297aa70b4a183115e`. `CoachingIntentSelector`'s typed, atomic `injection` seam — completing and hardening its pre-existing Gate C W2 (P1-06) per-operation override pair into one atomic contract, with a review-remediation round that also hardened the Round Board integration boundary and source-kind stability — has also **merged** — PR #905 @ `fab3120a651d9d7cd9f847256e421bdf0c1090e2` (see `GATE_G_STATUS.md` §Slice G2). `MatchFormatOverrideControls`'s typed, atomic `injection` seam, including a same-PR remediation round for same-match server-prop reconciliation, has also **merged** — PR [#908](https://github.com/lagebj/matchboard/pull/908) @ `21f283853462ec31c0dabbfce0e19dbd05bc533d` (see `GATE_G_STATUS.md` §Slice G2). `CompletedMatchAdvisorPanel`'s typed, atomic `injection` seam (its three mutations — clarification answer, development-suggestion confirmation, dismissal — plus a production/injected wrapper split so `useOrgSlug()` is isolated to production mode) is **implemented and awaiting review, not merged** — PR [#910](https://github.com/lagebj/matchboard/pull/910). This was the last of the five `AU-B1`-named seams; once it merges, every named seam will have landed, but `AU-B1` presentation adoption itself is still **not started** — no Gate B scenario has adopted any of the real panels yet.
- **Target behavior:** no behavior change; adopt the approved composition.
- **Domain contract:** unchanged.
- **Classification:** `PRESENTATION_ADOPTION`.
- **Acceptance criteria:** the 5 self-fetching panels named above each get a props-injection seam (same pattern as `AU-A8`) before or alongside this adoption; adoption does not fork a second implementation of any of them.

### `AU-B2` — Post-match Report lifecycle (B05, B05-COMPLETED)

- **Target:** `PostMatchReportShell` / post-match report page.
- **Owners:** `src/components/matches/post-match-report-shell.tsx`, `src/app/(app)/o/[orgSlug]/matches/[matchId]/post-match/page.tsx`, `src/lib/reports/post-match-report-view-model.ts`.
- **Design authority:** `OWNER_APPROVED`.
- **Current state:** ARR-0034 (**Resolved**) already unified League/Event post-match UI into one shell + view-model. Two real defects were found and disclosed, not fixed, during this wave: issue #809 (no actions-injection seam on `PostMatchPage`/`EventMatchReportPanel`) and issue #810 (duplicate unresolved-report/goal-attribution-gap banners between the shell and the nested page).
- **Target behavior:** no new behavior; fix #809/#810 as part of adopting this unit, since the candidate's own remediation history already validated the fix approach against real production functions (`summarizeMatchAttendance()`, `deriveCombinationsFromSegments()`, `computeGoalAttributionGap()`).
- **Domain contract:** unchanged.
- **Classification:** `ALREADY_CONFORMANT` (domain) + `PRESENTATION_REFACTOR` (fix #809/#810).
- **Acceptance criteria:** #809 and #810 both closed with regression tests; no second post-match UI path introduced.

### `AU-B3a` — League Match Details (B06-LEAGUE-*)

- **Target:** League Match Details route.
- **Design authority:** `OWNER_APPROVED`.
- **Current state:** `ALREADY_CONFORMANT` — real production route already exists.
- **Classification:** `ALREADY_CONFORMANT`.
- **Acceptance criteria:** none — adopt directly.

### `AU-B3b` — Event Match Details (B06-EVENT-*)

- **Target:** a dedicated Event Match Details route (does not exist today).
- **Design authority:** `OWNER_APPROVED`.
- **Current state:** no dedicated Event Match Details route; issue #696 (OPEN) names the gap at the Match Insights domain-layer level.
- **Domain contract:** `DR-6`/ADR-0168 (2026-12-07) — **decided**: Event gets a dedicated route with League parity, built on shared Match Details components, not an independent reimplementation.
- **Classification:** `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED` (decision recorded; implementation pending — see `DEPENDENCY_GRAPH.md` Slice G13).
- **Acceptance criteria:** ships as one implementation with `AU-E2a`, per ADR-0168; not started yet.

### `AU-B4` — Assistant Coach longitudinal match context (B07-*)

- **Target:** `CompletedMatchAdvisorPanel` / `src/lib/ai/presentation/completed-match-advisor.ts` —
  **not** the same component as `AU-A8`'s `AssistantCoachHypothesisPanel`; do not conflate the two
  when scoping Gate G work (F881-01 correction note).
- **Design authority:** `OWNER_APPROVED`.
- **Current state:** B07-TRIVIAL-FACT's presentation is `ALREADY_CONFORMANT`-adjacent (real
  pipeline; `viewModel` is already a prop, not self-fetched). It genuinely still needs an
  actions-injection seam, unlike `AU-A8`'s panel: `ClarifyCard`/`DevelopmentSuggestionCard` call
  `answerAiInsightClarificationAction`/`confirmAiDevelopmentSuggestionAction` directly with no
  override parameter (confirmed by reading the component, 2026-12-07 — this specific claim was
  re-verified, not retracted, during the F881-01 correction pass). B07-HISTORICAL-PATTERN's
  6-`SourceRecord` cross-match evidence drilldown is new — production's Advisor pipeline doesn't
  yet persist/expose evidence at that granularity.
- **Classification:** `PRESENTATION_ADOPTION` (trivial-fact) + `NEW_CAPABILITY` (historical-pattern drilldown).
- **Acceptance criteria (trivial-fact):** adopts once `CompletedMatchAdvisorPanel` has an
  injection seam of its own (same pattern as `AssistantCoachHypothesisPanel`'s `actions?` override,
  but implemented separately since it is a different component with different real actions).
- **Historical-pattern half — readiness state (F881-02 correction, 2026-12-07): requires further
  technical design, not independently implementable as written.** This entry previously implied
  the only gap was "a new evidence-persistence design," without naming what that design must
  actually specify. Corrected: before this half can be scoped as a Gate G slice, someone must
  define:
  1. **Storage shape** — what a "cross-match evidence record" (the UI Lab candidate's
     6-`SourceRecord` drilldown) actually persists, and whether it extends an existing table
     (e.g. an `AiAdvisorInsight`-adjacent record) or is new.
  2. **Source of the records** — which existing computation (if any) already produces
     match-level AI Advisor insights that could be aggregated across matches, versus whether this
     requires a new aggregation job.
  3. **Retention and volume** — how many historical records per player/opponent this persists and
     for how long, since "cross-match" implies accumulation over a season or more.
  4. **Read path** — how `CompletedMatchAdvisorPanel` (or a new component) queries "evidence
     across matches for this exact recurring pattern," distinct from its existing single-match
     `viewModel`.
  - **No architectural or policy decision blocks this** — it is purely undone technical design
    work, not a `DR`-numbered item. It does not block any other adoption unit in this register.
  - **Acceptance criteria:** not defined until the above is specified; do not schedule Gate G
    implementation against this half until a design answering all four points exists.

### `AU-B5` — Match lifecycle information ownership (B08-*)

- **Target:** full match lifecycle surface (preparation → live → after → report).
- **Owners:** `match-preparation-widget.tsx` → `live-match-client.tsx`/`follow-live-client.tsx` → `match-events-panel.tsx`/`match-stats-panel.tsx`/`match-after-match-panel.tsx` → post-match report shell.
- **Design authority:** `OWNER_APPROVED`.
- **Current state:** live reporting itself (ADR-0138) is `ALREADY_CONFORMANT` and canonical; B08-LIVE's UI stand-in is a fixture-injection limitation (`FollowLiveClient` not mounted), not a production gap.
- **Domain contract:** `DR-1`/ADR-0163 (Selection vs. MatchLineup) is now **decided** (stay distinct, consistency contract) — any lineup-touching part of this surface (B08-BEFORE's tactics display, specifically) must wait on Slice G8's implementation, shared with `AU-A6a`/`AU-A6b`.
- **Classification:** `ALREADY_CONFORMANT` (live reporting) + `POLICY_DECISION_REQUIRED` (lineup-touching parts — decision recorded, implementation pending).
- **Acceptance criteria:** non-lineup-touching parts (B08-LIVE, B08-REPORT-*) adopt via the same injection-seam pattern as `AU-B1`; B08-BEFORE's tactics display waits on Slice G8.

---

## Gate C

### `AU-C1` — Today quiet/decision/matchday presentation (C01, C02, C03-*)

- **Target:** `/o/[orgSlug]/today`.
- **Owners:** `today-surface.tsx`, `today-quiet-state.tsx`, `today-context-rail.tsx`, `today-matchday.tsx`, `today-operational-timeline.tsx`, `src/lib/touchline/presentation/today-matchday-phase.ts`, `today-matchday-readiness.ts`, `today-football-match.ts`.
- **Design authority:** `OWNER_APPROVED`.
- **Current state:** `ALREADY_CONFORMANT` baseline — this wave found and fixed 3 real production defects directly against the live surface (contradictory quiet/matchday messaging, busy-day chronology never surfacing, squad-readiness duplication). "Tactics readiness" is hardcoded `UNKNOWN` — no real signal exists yet.
- **Classification:** `ALREADY_CONFORMANT` + `PRESENTATION_REFACTOR` (the 3 fixes, confirm they landed; if not yet in `main`, land them with this slice).
- **Acceptance criteria:** tactics-readiness gap stays explicitly disclosed as `UNKNOWN` (never a fabricated signal) until a real tactics-readiness computation is scoped as its own future unit.

### `AU-C2` — Round Board planning core (C04, C05)

- **Target:** `/o/[orgSlug]/rounds/[matchRoundId]`.
- **Owners:** `round-board-production-adapter.ts`, `round-board-view-model.ts`, `compute-plan-integrity.ts`, `src/lib/selection/planning-boundary.ts`.
- **Design authority:** `OWNER_APPROVED*` (reconstructed — see `DESIGN_AUTHORITY_REGISTER.md`).
- **Current state:** `ALREADY_CONFORMANT` baseline; 7 real defects found/fixed in remediation (stale `resolvable` flag, impossible warning code, missing source-boundary guard on move, dropped mutation ids, silent-success-on-rejection, etc.).
- **Classification:** `ALREADY_CONFORMANT` + `PRESENTATION_REFACTOR`.
- **Acceptance criteria:** the 7 disclosed fixes land with this slice; issue #830 (desktop grid overflow, pre-existing, OPEN) is tracked separately and does not block this unit's own acceptance, but blocks full visual sign-off.

### `AU-C3a` — Round Board dense allocation (C06, dense-allocation half)

- **Target:** same Round Board.
- **Design authority:** `OWNER_APPROVED*`.
- **Classification:** `PRESENTATION_REFACTOR`.
- **Acceptance criteria:** adopt directly once `AU-C2`'s fixes land (same surface).

### `AU-C3b` — Round Board exact-position precision (C06, precision half)

- **Target:** same Round Board.
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** `Selection` has no position field at all (`prisma/schema.prisma`, confirmed).
- **Domain contract:** `DR-5`/ADR-0167 (2026-12-07) — **decided**: Round Board stays assignment-only; exact tactical verification belongs to the Lineup/Formation editor.
- **Classification:** `POLICY_DECISION_REQUIRED` (decision recorded — effectively ready now).
- **Acceptance criteria:** this unit reduces to confirming the existing "Open Lineup →" navigation affordance meets the approved design — not a new feature, and no schema change. Ready to close in Slice G12 (`DEPENDENCY_GRAPH.md`).

### `AU-C4` — Today Assistant Coach fallback (C07-*)

- **Target:** `/o/[orgSlug]/today` Assistant Coach panel.
- **Owners (new, real):** `today-assistant-coach-panel.tsx`, reusing shipped `AssistantCoachHypothesisPanel`, `AdvisorPanelStale`, `AdvisorPanelUnavailable`.
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** confirmed — Today has no real Assistant Coach data loader at all (`today/page.tsx` never passes `assistantCoachContext`).
- **Target behavior:** Today surfaces a situational Assistant Coach hypothesis (or an honest off/empty/error/stale state) the same way Player Detail does.
- **Domain contract:** needs (1) the real 3-layer capability gate (`isAiCapabilityEnabled` + active-connection check, same pattern as Round Board/Player Detail), (2) a new situational hypothesis-computation scope for Today's context specifically, (3) fingerprint-based freshness via `computeSourceFingerprint()`, (4) wiring into `today/page.tsx`'s existing `Promise.all`. ADR-0157 §4/§6 and ADR-0155 step B7 are the decisions this extends (by amendment, not supersession, per the wave's own `C07_PRODUCTION_INTEGRATION_GAP.md`).
- **Classification:** `DOMAIN_INTEGRATION`.
- **Acceptance criteria:** Today's Assistant Coach region is wired to a real, gated data loader; OFF/EMPTY/ERROR/STALE states are each honestly distinguishable (not collapsed into silent absence — same principle as `AU-D6b`'s issue #846); no AI-generated content is presented as an authoritative fact; Promote/Dismiss (if adopted) calls a real Server Action, not a simulated one.

### `AU-C5a` — Today same-day quick-add (C08-A, B, C)

- **Target:** Today same-day quick-add.
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** display-only fixtures; no browser-level journey connects display to the real mutation yet. Real defect found and fixed: guest-add actions lacked a cancelled-match guard, now fixed via `requireMatchNotCancelled()`.
- **Classification:** `PRESENTATION_ADOPTION` (partial — mutation wiring remains).
- **Acceptance criteria:** UI wired to the real `league-match-guest-actions.ts`/`match-helper-actions.ts` mutations end-to-end, not just displayed; the official register's "after RSVP" requirement stays explicitly disclosed as blocked (no automated RSVP-deadline mechanism exists — same gap as `AU-A7b`, tracked once).

### `AU-C5b` — Guest visibility in live-reporting pre-match package

- **Target:** `getLiveMatchPreMatchPackageAction`.
- **Current state:** issue #842 (OPEN) — guests are entirely absent; cannot be selected for a live event.
- **Classification:** `NEW_CAPABILITY`.
- **Acceptance criteria:** guests appear in the live pre-match package alongside registered players and match-day helpers, subject to the same eligibility rules `AU-C5a` enforces.

---

## Gate D

### `AU-D1a` — Player Detail exact-tactical position evidence (D01-AGREEING, D01-DIVERGING)

- **Target:** Player Detail Overview/Evidence.
- **Owners:** `player-current-story-card.tsx`, `player-position-map-widget.tsx`, `touchline-position-map.tsx`, `player-position-profile.tsx`, `player-evidence-view-model.ts`, `evidence-story.tsx`.
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** `ALREADY_CONFORMANT` — exact-tactical mount already shipped, unmodified.
- **Classification:** `ALREADY_CONFORMANT`.
- **Acceptance criteria:** none — adopt directly.

### `AU-D1b` — Player Detail consolidated 14-role evidence share (D02-POPULATED, D02-SPARSE)

- **Target:** same surface.
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** `collapseTacticalToProfile` has zero production callers; production's `buildEvidenceStories()` never actually populates `positionShares` — a wired slot with no real data source.
- **Domain contract:** needs `buildEvidenceStories()` (or an equivalent) to compute real `positionShares` data before the presentation can be adopted.
- **Classification:** `NEW_CAPABILITY`.
- **Acceptance criteria:** `positionShares` is populated from real evidence, not left empty; presentation adopts only after the data source exists.

### `AU-D2` — Player Detail match coverage (D04-FULL, D04-PARTIAL)

- **Target:** `player-match-timeline.tsx`.
- **Design authority:** `OWNER_APPROVED*`.
- **Classification:** `ALREADY_CONFORMANT`.
- **Acceptance criteria:** none — adopt directly. Lowest-risk unit in Gate D.

### `AU-D3` — Primary-position coach-approval proposal (D08-STRONG, D08-CONFLICT)

- Same decision and domain contract as `AU-A10` — **do not implement twice**; `AU-A10` is this capability's canonical contract. This entry exists only to record that D08's design (`position-proposal-review.tsx`, `profile-position-model.ts`) targets the identical production capability as A11.
- **Classification:** `DOMAIN_INTEGRATION` (see `AU-A10`).

### `AU-D4` — Attribute materiality/approval + per-attribute rebase (D07-AUTOMATIC, D07-MATERIAL, D07-REBASE)

- **Target:** Player Detail attribute history (`player-assessment-history-panel.tsx`).
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** D07-AUTOMATIC's presentation is `ALREADY_CONFORMANT`. ADR-0160 (Accepted) already decided the materiality thresholds (1pt auto cap, 3-match/0.7-confidence minimum, 2pt cumulative-drift approval trigger) and that rebase must become **attribute-level**, not player-level — `Player.evidenceCutoverAt` is currently player-wide (schema confirmed).
- **Domain contract:** needs a schema migration for per-attribute cutover, plus a materiality-policy service layered on ADR-0092's existing accumulator.
- **Classification:** `ALREADY_CONFORMANT` (D07-AUTOMATIC presentation) + `DOMAIN_INTEGRATION` (D07-MATERIAL/REBASE).
- **Acceptance criteria:** per-attribute `evidenceCutoverAt` (or equivalent) replaces the player-wide field without losing existing rebase history; materiality thresholds match ADR-0160's exact numbers; manual edits and automatic evidence-driven changes rebase independently per attribute.

### `AU-D5` — Evidence lineage / supersession display (D09-LINEAGE, D09-AMBIGUOUS)

- **Target:** new `evidence-lineage-display.tsx` over existing backend.
- **Owners:** `qualitative-evidence-service.ts`, `qualitative-evidence-extraction-contract.ts` (both real, unmodified, already shipping supersession/rejection behavior per ADR-0152).
- **Design authority:** `OWNER_APPROVED*`.
- **Classification:** `PRESENTATION_ADOPTION`.
- **Acceptance criteria:** none beyond standard adoption — genuinely new, low-risk presentation over already-correct data. One of the two best next Gate G candidates alongside `AU-D2`.

### `AU-D6a` — Assistant Coach development hypothesis & cross-source synthesis panel (D03-*, D06-*)

- **Target:** Player Detail Assistant Coach / Development.
- **Owners:** `assistant-coach-hypothesis-panel.tsx` (real, unmodified, reused directly — the
  identical component `AU-A8` covers; see that contract for its full data/action wiring).
- **Design authority:** `OWNER_APPROVED*`.
- **Classification:** `ALREADY_CONFORMANT`.
- **Acceptance criteria:** none for the panel itself — adopt directly, subject to `AU-D6b` below
  for the one real gap still found alongside it. (`AU-D6c`, originally a second real gap claimed
  here, was retracted on 2026-12-07 review — see that entry's correction record.)

### `AU-D6b` — Evidence source inspection & honest insufficiency state

- **Target:** same panel.
- **Current state:** issue #845 (OPEN) — `EvidenceRef` has no navigable source-detail capability, citations are text-only labels. Issue #846 (OPEN) — OFF/EMPTY/ERROR/STALE collapse into silent absence; a coach cannot tell "AI unavailable" from "no evidence yet" from "nothing interesting found." Also disclosed: a label bug (provenance-derived instead of kind-derived, mislabelling a `HUMAN_ASSESSMENT` as "Recorded fact") was found and fixed only inside the UI Lab candidate — **not verified against the real production surfaces**, which must be checked as part of this unit's acceptance.
- **Classification:** `NEW_CAPABILITY`.
- **Acceptance criteria:** `EvidenceRef` gains a real navigable source-detail view; each of OFF/EMPTY/ERROR/STALE renders a distinct, honest message; the kind-vs-provenance labeling bug is specifically checked against (not assumed absent from) every production surface that renders an `EvidenceRef`, not only the one this issue was found in.

### `AU-D6c` — Hypothesis promote/dismiss write path — RETRACTED (F881-01 correction, 2026-12-07)

- **Target:** same panel.
- **Original claim (now retracted):** "Promote/Dismiss are simulated — no real Server Action, no
  persisted hypothesis-decision record exists today." Classified `DOMAIN_INTEGRATION`.
- **Confirmed underlying problem:** this claim was factually wrong. It appears to have come from
  reading the *UI Lab fixture's* own simulated interaction (necessary there, since a fixture's
  synthetic hypothesis ids have no real `AssistantCoachHypothesis` row behind them — see
  `assistant-coach-hypothesis-panel.tsx`'s own doc comment) without separately verifying whether
  the equivalent *production* path was real.
- **Corrected interpretation:** `confirmAssistantCoachHypothesisAction()`/
  `dismissAssistantCoachHypothesisAction()` (`assistant-coach-actions.ts`) are real, already
  shipped, authenticated, tenant-scoped Server Actions. Confirmation moves the hypothesis's state
  to `PROMOTED`, creates a real `DevelopmentThread` + observation preserving provenance ("Promoted
  from an Assistant Coach hypothesis"), and is audited (`logSecurityEvent`). Dismissal moves state
  to `DISMISSED`, no canonical write. The AI-hypothesis-vs-authoritative-fact distinction the
  original acceptance criteria asked for is already enforced in the persisted record's shape
  (a hypothesis is never itself treated as the development-thread fact; promotion explicitly
  creates a new, human-confirmed observation referencing it).
- **Evidence this finding is closed:** direct read of `assistant-coach-actions.ts` (full file,
  2026-12-07) and `assistant-coach-hypothesis-panel.tsx` (confirming the real actions are called
  by default, with no override in production).
- **Classification:** `ALREADY_CONFORMANT` (merged into `AU-D6a` — see that entry). This unit is
  retained in this document only as the correction record, not as outstanding work.
- **Acceptance criteria:** none — already satisfied in production.

---

## Gate E

### `AU-E8` — Structured squad proposal & exact-slot validation (E08-VALID, -INVALID, -EXISTING, -PROVIDER-FAILURE)

- **Target:** Event planning / League squad selection, a new structured Assistant Coach proposal review surface.
- **Design authority:** `OWNER_APPROVED*` (PR #867, unscoped, diff-confirmed E08-only — see `DESIGN_AUTHORITY_REGISTER.md`).
- **Current state, precisely separated (per the brief's explicit 9-point requirement):**
  1. **Existing provider-independent positional validation** — real, unmodified, already production: `classifyExactSuitability()`, `deriveExactTargetRole()`, `matchSlotsToCandidates()`, `computeExactFormationCoverage()` (`src/domain/positions/`), governed by ADR-0129/ADR-0154/ADR-0116. Reusable as-is.
  2. **Existing League and Event eligibility services** — real, unmodified: `getTargetTeamEligibility()`/`canMoveForRole()` (`src/lib/selection/`) for League; `assertEligibleEventMatchPlayer()` (`src/lib/events/event-match-eligibility.ts`) for Event — but the latter is **DB-backed** and cannot be called from a pure validation function the way the League functions can; a production integration must call it directly (not reproduce its rule), unlike this wave's necessarily fixture-local reproduction.
  3. **Existing lineup and squad mutation actions** — real: `draft-selection-actions.ts`, `lineup-actions.ts`, `event-squad-commit-actions.ts`. None of them accept a structured proposal as input today; none were called by this wave (by design — "Apply proposal" is permanently disabled).
  4. **Missing production structured-proposal contract** — `src/lib/ai/contracts.ts`'s real `advisorResponseSchema` has no structured squad-proposal shape; this wave's `SquadProposalPayload`/`ProposedPlayerIntention` types are fixture-local only, deliberately never imported by production code.
  5. **Missing provider-to-proposal integration** — no Assistant Coach provider call produces a structured proposal today; `assistantCoachState: SIMULATED_ONLY` in every scenario is the explicit marker that this is synthetic, not real-provider output.
  6. **Requirements for safe application of a proposal** — a real "Apply" action would need to re-run the full L1–L6 validation pipeline server-side (never trust client-computed validation), then call the real mutation actions from item 3 — this wave proves the validation pipeline is buildable from real canonical functions, not that applying is safe yet.
  7. **Concurrency and stale-proposal protection** — this wave's staleness check (`inputFingerprint` vs. `computeFixtureFingerprint(match)`) is a fixture-local pattern proving the *shape* of a staleness check; it is not connected to any real optimistic-concurrency field, because none exists (`DR-3`).
  8. **Evidence provenance and explanation requirements** — this wave explicitly never reads `claimedEligible`/`claimedExactSlotId`/`claimedReadyToApply`/`claimedFormationCoverage` (untrusted provider claims) — confirmed by grep; distinguishes `proposedPlayerRef` from `resolvedPlayerRef` throughout. This pattern should carry over unchanged to a real implementation: provider output is always advisory, re-derived facts are always authoritative.
  9. **Architectural decisions this depends on — all now decided (2026-12-07), none implemented
     yet:** `DR-1`/ADR-0163 (Selection/MatchLineup stay distinct, enforced consistency contract —
     this wave deliberately scoped around it, a real implementation cannot), `DR-3`/ADR-0165
     (concurrency field on the model ADR-0163 names canonical), `DR-4`/ADR-0166 (the planning
     domain owns the structured-proposal contract; A10 and E08 ship as one implementation, per
     ADR-0166's explicit requirement).
- **Target behavior:** out of scope to specify fully here until Slices G8→G9→G10
  (`DEPENDENCY_GRAPH.md`) land — this contract documents the validated *shape* (the L1–L6
  pipeline, the assignment-graph integrity stage, the disposition ladder
  `UNVERIFIABLE → STALE → INVALID_ALTERNATIVE → INCOMPLETE_ALTERNATIVE → VALID_ALTERNATIVE`) as
  the one ADR-0166 requires a real implementation to reuse, not invent a second validation design.
- **Domain contract:** reuse `src/domain/positions/*` and `src/lib/selection/*` functions
  directly, exactly as this wave does; call (never reproduce) `assertEligibleEventMatchPlayer()`
  for Event; the structured-proposal schema's exact shape is Gate G design work under ADR-0166's
  ownership rule; re-run validation server-side before any real "Apply."
- **Classification:** `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED` (decision recorded;
  implementation pending).
- **Acceptance criteria (once Slices G8/G9/G10 land):** the disposition ladder and
  assignment-graph integrity stage are reused, not reimplemented; Event eligibility is a real
  call, not a reproduction; the "Apply" action re-validates server-side against current data
  immediately before mutating, and rejects on any staleness/conflict; provider-claimed fields
  remain non-authoritative inputs only; existing Event squad generation, League Round Board, and
  manual selection/lineup editing continue to work unmodified (explicit non-goals from this
  wave's own `BLOCKERS.md`, carried forward).

### `AU-E1` — League temporal orientation (E01-MID-SEASON, E01-SEASON-CLOSED)

- **Target:** League Surface route.
- **Owners:** `src/lib/touchline/presentation/league-view-model.ts`, `league-surface.tsx`, `league-season-rail.tsx`, `league-focused-round.tsx`, `league-operational-match-row.tsx`, `league-history-rounds.tsx` (ADR-0144, Accepted).
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** `ALREADY_CONFORMANT` — unique among Gate E units: zero new/directional presentation, 100% real shipped code behind a fixture-safe mount.
- **Classification:** `ALREADY_CONFORMANT`.
- **Acceptance criteria:** none beyond adoption. Pre-existing ARR-0035 (unscoped hrefs) is disclosed but out of this unit's scope — track separately.

### `AU-E2a` — Event Match Detail route / per-match selection (E02-*)

- **Target:** an Event-day timeline with per-match navigation — does not exist in production.
- **Current state:** no Event Match Detail route or per-match selection exists at all.
- **Classification:** `NEW_CAPABILITY`.
- **Acceptance criteria:** scope this alongside `AU-B3b` (Event Match Details) — both name the same underlying gap (Event lacks a dedicated match-level route); resolve `DR-6` once for both rather than separately.

### `AU-E2b` — Event-day lifecycle label correction (E02-*, presentation half)

- **Target:** same Event-day surface.
- **Owners:** `src/lib/matches/match-presentation.ts`, `TouchlineTimeline`, `ScorebookMatchRow`, `TouchlinePageHeader`, `TabRail`.
- **Current state:** candidate's lifecycle projection intentionally corrects real production mislabeling of DRAFT/REPORTED/cancelled/simultaneous states. Confirmed still-open: issue #852 (kickoff/label overlap) and issue #853 (an E02-specific unqualified "FT" label — distinct from the Gate-B-era "FT" instance PR #855 already fixed; do not assume #855 closed this one).
- **Classification:** `PRESENTATION_REFACTOR`.
- **Acceptance criteria:** #852 and #853 both closed with regression tests targeting the Event-day surface specifically (not re-using the #855 test, which covers a different call site).

### `AU-E3` — Season Review evidence stories (E03-RICH, E03-SPARSE)

- **Target:** `/o/[orgSlug]/season` Season Review.
- **Owners:** `season-review-view-model.ts`, `season-review-overview/teams/development.tsx`, `season-review-tabs.ts` (real, unmodified).
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** base surfaces `ALREADY_CONFORMANT`. A season-over-season comparator panel is new — `buildSeasonReviewViewModel()` has no comparator input today.
- **Classification:** `ALREADY_CONFORMANT` (base) + `NEW_CAPABILITY` (comparator).
- **Acceptance criteria (base):** adopts directly.
- **Comparator half — readiness state (F881-02 correction, 2026-12-07): requires further
  technical design, not independently implementable as written.** Before this half can be scoped,
  someone must define:
  1. **Which prior season(s)** a comparison targets — immediately-preceding only, or any selected
     past season, and how that selection is made.
  2. **What is compared** — which fields of the season-review view model have a meaningful
     season-over-season comparison (e.g. squad-size, result record, development-trend counts) and
     which do not (a one-off qualitative observation has no obvious "compare to last season"
     meaning).
  3. **Data availability** — whether every org has usable prior-season data to compare against,
     and what the comparator shows when it does not (this must follow ADR-0170's "unresolved,
     never fabricated" principle if data is genuinely missing, not a zero/empty default).
  4. **`buildSeasonReviewViewModel()`'s actual extension shape** — the added input/output
     contract, not just "extended with a prior-season input."
  - **No architectural or policy decision blocks this** — purely undone technical design, not a
    `DR`-numbered item.
  - **Acceptance criteria:** not defined until the above is specified.

### `AU-E7` — Season Review seasonal themes / Team Patterns (E07-INSUFFICIENT, E07-TWO-WINDOWS)

- **Target:** Season Review Team Patterns tab.
- **Owners:** `team-season-profile/{contracts,presentation,qualitative-patterns,trajectory}.ts`, `team-patterns-tab.tsx` (ADR-0156, Accepted).
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** base surface `ALREADY_CONFORMANT`. A per-window pattern breakdown is new — `TeamPatternsTab` never renders this today.
- **Classification:** `ALREADY_CONFORMANT` (base) + `NEW_CAPABILITY` (per-window breakdown).
- **Acceptance criteria (base):** adopts directly.
- **Per-window breakdown half — readiness state (F881-02 correction, 2026-12-07): requires
  further technical design, not independently implementable as written.** Before this half can be
  scoped, someone must define:
  1. **What "window" means here** — the existing `team-season-profile/*` modules' own windowing
     concept (if any) must be identified and reused, or a new windowing definition specified; this
     contract does not currently name which.
  2. **The breakdown's exact shape** — per-window counts, per-window qualitative summaries, or
     something else, and how it's distinct from the base (already-conformant) Team Patterns
     presentation.
  3. **Insufficient-data behavior** — E07-INSUFFICIENT already demonstrates a real "not enough
     data" state for the base surface; the per-window breakdown needs its own equivalent, not an
     assumption that every window has enough data.
  - **No architectural or policy decision blocks this** — purely undone technical design, not a
    `DR`-numbered item.
  - **Acceptance criteria:** not defined until the above is specified.

### `AU-E4` — Opponent Detail ↔ Match Preparation (E04-KNOWN, E04-UNKNOWN)

- **Target:** Match Preparation panel ↔ Opponent Detail panel via `?panel=` navigation.
- **Owners:** `src/lib/matches/match-insights/opponent-context.ts`, `opponent-memory-view-model.ts`, `src/lib/audit/opponent-history.ts`, `match-outcome.ts`, `MatchIdentityCard`, `MatchPreparationWidget`, `MatchOpponentMemory`, `PreviousEncountersDisplay` (all real, unmodified).
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** compact memory widget `ALREADY_CONFORMANT`; Opponent Detail panel composition is `PRESENTATION_ADOPTION`. Four confirmed, still-open production defects block a clean adoption — none are inherited debt this unit can carry forward silently:
  1. **Issue #859** (OPEN) — `buildOpponentContext()`'s `?? 0` fallback can fabricate a 0-0 draw for an encounter with no recorded sporting evidence, and its query admits future/cancelled fixtures by construction. This directly violates the brief's own "do not treat AI-generated suggestions as authoritative facts" principle applied to deterministic code — a fabricated fact is worse than an AI hedge.
  2. **Issue #860** (OPEN) — no link back to the specific match being prepared; this wave's CTA is directional only.
  3. **ARR-0055** (`Identified`, 2026-12-01) — Opponent Detail's real production page renders a *different*, unreconciled tactical-tendency system (`OpponentTacticalTendencySection`) than the compact-memory "Recurring tactical evidence" section this candidate reuses.
  4. **ARR-0056** (`Identified`, 2026-12-01) — `OpponentSportingEvidence` and `PostMatchReport` are two independent, unreconciled score sources; this fixture keeps them consistent only by construction.
- **Classification:** `ALREADY_CONFORMANT` (compact widget) + `PRESENTATION_ADOPTION` (Opponent Detail panel) — both gated on fixing #859/#860/ARR-0055/ARR-0056 first.
- **Acceptance criteria:** #859 fixed (no fabricated scores; future/cancelled fixtures excluded from opponent history computation); #860 fixed (real navigation back to the match being prepared); ARR-0055 and ARR-0056 each either resolved or have an owner-accepted containment rule before this unit's panel composition ships.

### `AU-E5` — Team Detail task-specific composition (E05-FOCUS, E05-MOVEMENT, E05-HISTORY)

- **Target:** Team Detail page — a 9-tab rail (3 enabled: Focus/Movement/History) replacing an unconditional 7-card metric strip + 6 action buttons.
- **Owners:** `src/lib/coaching/team-focus.ts`, `team-season-profile/{presentation,qualitative-patterns,trajectory}.ts` (real, unmodified).
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** Focus/Movement are a genuinely different, real-data information layout from production today. History is blocked on issue **#862** (OPEN) — production's real `finalizedRounds` query has no `leagueSeasonId` filter, so History currently shows unscoped data.
- **Classification:** `PRESENTATION_REFACTOR` (Focus, Movement) — History sub-unit is additionally gated on fixing #862 first.
- **Acceptance criteria:** Focus/Movement adopt directly; History does not ship until `finalizedRounds` is scoped to the selected League Season (#862 closed with a regression test).

### `AU-E6` — Settings and rules administration (E06-SETTINGS, E06-RULES-VALID, E06-RULES-EDGE, E06-GROUP-ACCESS)

- **Target:** `/settings` and rules administration surfaces.
- **Owners:** `src/lib/rules/validate-rules.ts` (real, unmodified, used for both live-draft and import validation), role-gated Settings sections.
- **Design authority:** `OWNER_APPROVED*`.
- **Current state:** `PRESENTATION_ADOPTION` — real validator/action logic faithfully reproduced. This Gate F reconciliation pass found and filed a **new** confirmed-open defect while verifying this unit: **issue #865** — `GET /api/rules`'s own export envelope fails `POST /api/rules`'s own import validation at the root-field level, a real export/import round-trip bug, found using the real validators (not a UI Lab artifact).
- **Classification:** `PRESENTATION_ADOPTION`.
- **Acceptance criteria:** #865 fixed (export envelope round-trips cleanly through import validation) before or alongside adoption, since the candidate's own RULES-EDGE scenario depends on the validator behaving consistently in both directions.

# Gate G Implementation Status

Gate G is Controlled Production Convergence: bringing the adoption units Gate F specified
(`PRODUCTION_ADOPTION_MATRIX.md`, `PRODUCTION_CONTRACTS.md`) into the real application, one
bounded, sequential pull request at a time (`DEPENDENCY_GRAPH.md`). This document is the running
record of what has actually shipped — it does not replace or duplicate the Gate F contracts, and
it is not a new programme-management framework: one row per adoption unit, updated as each PR
merges.

| Unit | Slice | Status | PR | Notes |
|---|---|---|---|---|
| `AU-A2` | G1 | `IMPLEMENTED_AWAITING_REVIEW` | (this PR) | Round Board / Today decision anatomy (A03-S1..S4). See "AU-A2" below. |

## `AU-A2` — Round Board / Today decision anatomy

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

**Recommended next G1 unit:** `AU-D2` or `AU-D5` (per `DEPENDENCY_GRAPH.md`'s own recommendation —
both are explicitly named as the lowest-risk units in the entire programme, and establish the
same adoption pattern this unit used). The other nine Gate F G1 units remain unstarted.

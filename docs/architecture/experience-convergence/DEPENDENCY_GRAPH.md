# Dependency Graph — Recommended Gate G Sequence

Ordered by canonical prerequisites, shared reusable components, data/service dependencies, risk,
user-facing value, and independent verifiability — **not** by Gate A→B→C→D→E order, per the
brief's explicit instruction.

**Updated 2026-12-07 (PR #881 remediation)** to reflect the twelve product-owner decisions now
recorded in `DECISION_REGISTER.md`/ADR-0163 through ADR-0172. A decision being recorded does
**not** mean its implementation exists — every slice below that depends on a decision still
requires real Gate G engineering; "depends on `DR-n`" below now means "depends on the *decided*
direction `DR-n`/its ADR names," not "blocked on an undecided policy question." Only `DR-8`
(tooling, not a policy question) and the RSVP-automation question for `AU-A7b` remain genuinely
undecided inputs to this graph.

This repository requires sequential pull requests (see `AGENTS.md`/`docs/development/coding-
agent-working-session.md`). The slices below are listed in recommended order for that reason —
even where two slices have no direct dependency on each other, open and merge them one at a time,
never as concurrent PRs, unless the product owner explicitly directs otherwise for a specific
pair.

## Important caveat before using this sequence

Several `PRESENTATION_REFACTOR` units (`AU-C1`, `AU-C2`) describe defects that the research for
the original Gate F pass found **already fixed directly in the real production component**,
because the UI Lab wave's PR edited that real file (e.g. PR #826, #829) — the wave's own
"candidate" work and the production fix were the same commit. Re-verify current `main` before
scoping a slice for these: the remaining work may be nothing more than confirming design
conformance, not new engineering. This register does not re-audit every such claim against
today's exact `main` — that re-check is itself the first step of any slice that touches
`AU-C1`/`AU-C2`.

Separately, F881-01 (an independent review of this document set) found and corrected a real
factual error: `AU-A8` and `AU-D6c` had wrongly claimed `AssistantCoachHypothesisPanel`'s
promote/dismiss actions were simulated and needed a new injection seam. Both are real,
already-shipped, and already wired into production (see `PRODUCTION_CONTRACTS.md`'s correction
records). `AU-A8` moves from Slice G4 into Slice G1 below as a result, and the shared
injection-seam work in Slice G2 no longer includes `AssistantCoachHypothesisPanel` — only the
components independently re-verified to still need it.

Also note: not every `PRESENTATION_REFACTOR`/`PRESENTATION_ADOPTION` unit below carries a fully
detailed, implementation-ready technical contract — a handful of `NEW_CAPABILITY` units
(`AU-B4` historical-pattern half, `AU-E3`/`AU-E7` new halves) are explicitly marked in
`PRODUCTION_CONTRACTS.md` as requiring further technical design before they are independently
implementable (F881-02). Where a slice below includes one of these, its own first step is that
design work, not implementation — this is called out per slice.

## Slice G1 — Low-dependency production conformance and presentation adoption (no prerequisites, parallelizable within the slice; still land as sequential PRs)

**11 units**, in four distinct groups — do not treat the already-conformant units as unfinished
implementation; they need verification, not new code:

- **Already conformant — verification only (6 units):** `AU-A1`, `AU-A8`, `AU-D2`, `AU-D6a`,
  `AU-E1`, `AU-B3a`. Production already does exactly what the approved design specifies; nothing
  to build. `AU-A8` joined this group in the 2026-12-07 correction (see caveat above) — it needs
  no further engineering at all, only confirmation.
- **Actual presentation adoption work (3 units):** `AU-A2`, `AU-D1a`, `AU-D5`. Real domain logic
  already exists and is correct; a new presentation layer must still be built over it.
- **Sub-units requiring only base-surface confirmation (2 units):** `AU-E3` (base half only —
  its comparator half is a separate, decision-gated unit, see below), `AU-E7` (base half only —
  its per-window-breakdown half is likewise separate). Confirming the base half is
  `ALREADY_CONFORMANT` does not imply the other half of either unit is ready; it isn't (F881-02).
- **Decision authority:** none required for any of the 11; all design references are
  `GOLDEN_PUBLISHED` or `OWNER_APPROVED`(*).
- **UI regression risk — not zero for any of the 11, including the "already conformant" group:**
  re-platforming or adopting a real design, even over already-correct domain logic, can still
  introduce responsive, accessibility, navigation, or interaction regressions. Having no backend
  dependency and no open decision is not the same as having no risk. Each unit still needs its
  own responsive/accessibility/navigation/interaction verification pass, not just a
  domain-correctness check — this applies uniformly across all four groups above, including the
  already-conformant ones (confirming "production already does this" does not itself confirm the
  responsive/a11y/navigation/interaction behavior survives the design's specific presentation).
- **Test requirements:** existing component/unit tests continue to pass; a visual conformance
  check against the design reference; a responsive/accessibility/navigation/interaction
  verification pass per unit (not a lighter "smoke check" for the already-conformant group — the
  risk there is identical, only the domain-logic risk is absent).
- **Rollback:** revert the PR; no data migration to unwind.
- **Remaining blockers:** none.

## Slice G2 — Shared injection-seam prerequisite (corrected scope)

**Scope:** give `MatchTacticsPanel`, `PlannedPlayingTimePanel`, `CoachingIntentSelector`,
`MatchFormatOverrideControls`, `CompletedMatchAdvisorPanel`, `EventMatchLineupPanel`, and
`FollowLiveClient` a props/actions-injection alternative to their current self-fetch/self-mutate
pattern (same real data shape either way; existing self-fetching call sites keep working
unmodified) — the same pattern `AssistantCoachHypothesisPanel` already has in production.
**`AssistantCoachHypothesisPanel` itself is removed from this slice's scope** (F881-01
correction): it already has this seam, already shipped, and needs no further work.

- **Why here:** named independently by the Gate A, Gate B, and Gate C reconciliation passes as
  the blocking technical prerequisite for `AU-B1` and `AU-B4` (trivial-fact half), and indirectly
  `AU-B5`'s non-lineup-touching parts.
- **Decision authority:** none required; pure refactor of existing components.
- **Production owner:** the 7 components named above, each independently.
- **Blocks:** `AU-B1`, `AU-B4` (trivial-fact).
- **Test requirements:** existing tests continue to pass unmodified (self-fetch path untouched);
  new injected-state/actions path gets its own test per component.
- **Rollback:** revert; self-fetch remains the only path.
- **Remaining blockers:** none — implementable now.

## Slice G3 — Today / Round Board conformance confirmation

**Units:** `AU-C1`, `AU-C2`, `AU-C3a`.

- **Decision authority:** none required.
- **Depends on:** nothing new — re-verify the caveat above first.
- **Blocks:** nothing else; `AU-C3b` is handled in Slice G12 below (its decision, `DR-5`, is now
  recorded — ADR-0167).
- **Test requirements:** the wave's own disclosed defect list, re-checked against current `main`.
- **Rollback:** revert if re-verification finds the fix was not actually applied.
- **Remaining blockers:** none.

## Slice G4 — Match Details adoption (depends on G2)

**Units:** `AU-B1`, `AU-B4` (trivial-fact half).

- **Decision authority:** none required.
- **Depends on:** Slice G2 (injection seam for the 7 components it covers).
- **Test requirements:** component renders identically via both self-fetch and injected-state
  paths.
- **Rollback:** revert; seam stays available for future use even if adoption is rolled back.
- **Remaining blockers:** Slice G2 must land first.

## Slice G5 — Disclosed-defect remediation (independent of each other, bundle or split freely)

**Units:** `AU-B2` (#809, #810), `AU-C5a` (confirm cancelled-match guard already landed), `AU-E4`'s
prerequisite fixes (#859, #860), `AU-E5`'s History fix (#862), `AU-E6`'s fix (#865).

- **Decision authority:** issue #859's fix is now governed by ADR-0172 (canonical-result
  precedence) rather than an undecided question — implement against that decision directly.
- **Depends on:** nothing architectural — each is a plain defect fix with a regression test.
  `AU-E4`'s panel-composition adoption itself additionally needs Slice G11 (opponent evidence
  reconciliation, ADR-0171/ADR-0172), but the #859/#860 fixes do not — ship them regardless of
  when Slice G11 lands.
- **Test requirements:** one regression test per issue number, named after the issue; #859's test
  specifically proves no fabricated 0-0 draw and no future/cancelled fixture appearing as a
  completed result (ADR-0172's exact requirements).
- **Rollback:** revert per-defect; no cross-defect coupling.
- **Remaining blockers:** none.

## Slice G6 — Player Intelligence domain integration (ADR-0160 decided; not yet implemented)

**Units:** `AU-A10`/`AU-D3` (one capability, two scenario sources — coach-approved primary-position
proposals), `AU-D4` (attribute materiality + per-attribute rebase).

- **Decision authority:** ADR-0160 (Accepted 2026-11-23) already decided this; implementation has
  simply not started. Resolve the `PlayerProfileSuggestion`/ARR-0049 schema-revival-vs-fresh-
  design question ADR-0160 explicitly left open before writing migrations.
- **Production owner:** `player-evidence-service.ts`, `qualitative-evidence-extraction-contract.ts`,
  `evolvePlayerPositionProfile()`, `player-assessment-history-panel.tsx`.
- **Migration risk:** real — a schema migration for per-attribute `evidenceCutoverAt` touches
  existing attribute-history data; use expand/contract per ADR-0105 (`docs/development/coding-
  agent-working-session.md`'s "Remote infrastructure discipline" / production-migrations
  guidance).
- **Test requirements:** new TDD coverage for the materiality thresholds (ADR-0160's exact
  numbers) and the pending-proposal approve/reject flow; existing automatic non-position attribute
  mutation behavior must remain regression-tested as unaffected.
- **Rollback:** contract-phase migration rollback plan required before this slice starts, per the
  expand/contract discipline.
- **Remaining blockers:** the schema-revival-vs-fresh-design question above (an implementation
  choice to make at slice-start time, not a new policy decision to seek).

## Slice G7 — Round Board / Today secondary units (no sequencing constraint)

**Units:** `AU-A3` (A04-S1/S2/S3/S5/S6 — S4 moved to Slice G12), `AU-A4`, `AU-A7a`, `AU-C4`,
`AU-C5b`, `AU-D1b`, `AU-D6b`.

- **Decision authority:** none required — `AU-C4` extends ADR-0157/ADR-0155 (an already-decided
  pattern, pure `DOMAIN_INTEGRATION` build, not a new decision).
- **Schedule by product priority**, not dependency — none of these block or are blocked by
  anything else in this graph.
- **Test requirements:** per-unit, as specified in `PRODUCTION_CONTRACTS.md`.
- **Remaining blockers:** none.

## Slice G8 — Selection/MatchLineup consistency-contract implementation (ADR-0163)

**Units:** implements the consistency contract ADR-0163 requires; unblocks `AU-A6a` (once
re-approved — see Design Authority note below), `AU-B5` (lineup-touching parts), and is itself a
prerequisite for Slice G9.

- **Decision authority:** **Decided — ADR-0163 (2026-12-07).** `Selection` and `MatchLineup`
  remain two distinct models (squad allocation/eligibility vs. tactical placement); this slice
  implements the enforced consistency contract between them, **not** a model unification or
  merge — do not scope this slice as "unify Selection and MatchLineup."
- **Production owner:** `src/app/(app)/matches/lineup-actions.ts`, `src/app/(app)/rounds/
  [matchRoundId]/draft-selection-actions.ts`, and every other mutation path either model exposes.
- **What this slice must deliver** (per ADR-0163 §3): enforcement at every lineup-mutation
  boundary that a placed participant is currently selected and eligible; an existing-data
  reconciliation pass over assignments created before the contract existed; a defined behavior for
  an assignment that becomes invalid after the fact (visible, actionable — never silently dropped
  or left in place).
- **Migration risk:** highest in this programme — touches every lineup/selection read and write
  path, by design (per `ADR-0163`'s own consequence analysis). This is real engineering scope,
  not a documentation exercise.
- **Test requirements:** every existing caller of both `Selection` and `MatchLineup`/
  `MatchLineupAssignment` audited and updated to enforce the contract; regression coverage for the
  specific previously-confirmed production bug (AI Advisor blind to lineup edits, ARR-0051's
  original symptom).
- **Rollback:** this slice needs its own explicit rollback plan authored at implementation time —
  the enforcement check can be feature-flagged or added additively (reject-on-violation can ship
  behind a flag before becoming unconditional) to allow a safe rollback path.
- **Design-authority note:** `AU-A6a`/`AU-A6b`'s own design references are currently
  `INVALID_OR_STALE` (see `DESIGN_AUTHORITY_REGISTER.md`) — a fresh `/visual-approve` is needed
  before this slice's UI-facing parts can be merged as "approved," independent of this
  architectural decision being settled.
- **Remaining blockers:** none architectural; real engineering effort is the blocker.

## Slice G9 — Concurrency protection on planning aggregates (ADR-0165; depends on G8)

**Units:** unblocks `AU-A6b`, contributes to Slice G10.

- **Decision authority:** **Decided — ADR-0165 (2026-12-07).** Detect and reject stale planning
  mutations via explicit revision/version semantics on the aggregate `ADR-0163` names canonical
  for each concern — not a schema-wide revisioning effort.
- **Depends on:** Slice G8 must land first (the revision field must be added to the model
  `ADR-0163`'s consistency contract is already enforcing, not speculatively ahead of it).
- **Production owner:** the same mutation boundary Slice G8 updated.
- **Test requirements:** a genuine concurrent-edit integration test (two simulated concurrent
  writers), not just a unit test of the comparison logic; the conflict must be reported in a form
  the client can act on, and the coach must be able to refresh and reconcile (ADR-0165's explicit
  requirement).
- **Rollback:** additive column; revertible without data loss.
- **Remaining blockers:** Slice G8.

## Slice G10 — Structured proposal capability (ADR-0166; depends on G8, G9)

**Units:** `AU-A9` (A10) and `AU-E8` (E08) — **one capability, implemented once**, per ADR-0166's
explicit requirement that these ship as a single implementation.

- **Decision authority:** **Decided — ADR-0166 (2026-12-07).** The planning domain owns the
  validated proposal contract; AI providers produce untrusted inputs to it; existing canonical
  eligibility/suitability functions remain authoritative; validation re-runs server-side
  immediately before mutation.
- **Depends on:** Slice G8 (consistency contract) and Slice G9 (concurrency) both landed.
- **What to reuse without reinventing:** E08's validated pipeline shape — the L1–L6 validation
  ladder, the assignment-graph integrity stage, the disposition ladder
  (`UNVERIFIABLE → STALE → INVALID_ALTERNATIVE → INCOMPLETE_ALTERNATIVE → VALID_ALTERNATIVE`), and
  the "provider claims are never authoritative" pattern — all already proven against real
  canonical functions in `docs/ui-lab/gate-e-w7-candidates/`.
- **Production owner:** new planning-domain module (schema/ownership not yet named — ADR-0166
  does not prescribe the exact persistence shape); existing `src/domain/positions/*`,
  `src/lib/selection/*`, and (for Event, a **real call**, never a reproduction)
  `assertEligibleEventMatchPlayer()`.
- **Test requirements:** re-run the validation pipeline server-side immediately before any real
  "Apply" action; Event eligibility must be a real call, never a reproduction, unlike the UI Lab
  version; every E08 validation invariant (exact-slot validation, simultaneous formation coverage)
  must have an equivalent production test.
- **Rollback:** the "Apply" action should be the last part of this slice shipped, behind a flag if
  needed, since it's the only part with a real mutation side effect — validation-only UI can ship
  and be used (read-only) well before Apply does.
- **Design-authority note:** `AU-A9`/A10's design reference is `INVALID_OR_STALE` — a fresh
  `/visual-approve` is needed before this slice's UI is merged as "approved."
- **Remaining blockers:** Slices G8 and G9.

## Slice G11 — Opponent evidence reconciliation (ADR-0171, ADR-0172; depends on G5's #859/#860 fixes)

**Units:** `AU-E4` (panel composition).

- **Decision authority:** **Decided.** ADR-0171 — one canonical opponent-evidence interpretation
  with multiple contextual presentations (Opponent Detail comprehensive, Match Preparation
  concise). ADR-0172 — canonical Matchboard match results take precedence for opponent score.
- **Production owner:** `src/lib/matches/match-insights/opponent-context.ts`,
  `src/lib/opponents/playing-style-query.ts`, `OpponentTacticalTendencySection`,
  `src/lib/audit/opponent-history.ts`.
- **What this slice must deliver:** reconcile `opponent-context.ts`'s pattern system and
  `playing-style-query.ts`'s tendency system onto one shared interpretation (ADR-0171 does not
  mandate which survives — verify correctness of the surviving computation against real data
  before picking); implement ADR-0172's precedence rule in `buildOpponentContext()`/
  `getOpponentHistory()`.
- **Test requirements:** a reconciliation test proving Opponent Detail and Match Preparation agree
  on the same opponent/fixture's evidence; the #859 regression test from Slice G5 continues to
  pass against the reconciled implementation.
- **Rollback:** revert to the pre-reconciliation dual-source state; no data loss since neither
  source is deleted, only how they're read is changed.
- **Remaining blockers:** Slice G5's #859/#860 fixes land first (this slice's panel composition
  is additionally gated on them per `AU-E4`'s own contract).

## Slice G12 — Decision-resolved, low-engineering units

**Units:** `AU-C3b` (`DR-5`/ADR-0167), `AU-A3` A04-S4 (`DR-9`/ADR-0170).

- **Decision authority:** both decided. `ADR-0167`: Round Board stays assignment-only; the
  required "Open Lineup →" navigation affordance is already shipped — this unit reduces to
  confirming it meets the approved design. `ADR-0170`: conflicting evidence is displayed with
  provenance and an unresolved-conflict state, never fabricated into consensus — `AU-A3`'s A04-S4
  needs the presentation work this decision specifies (authoritative-fact / supporting /
  contradicting / unresolved-conflict vocabulary), which has not been built yet.
- **Test requirements:** `AU-C3b` — confirm existing navigation affordance, no new test needed if
  it already meets the design; `AU-A3` A04-S4 — a test proving the conflict renders with both
  sources' provenance and an explicit unresolved state, never a fabricated single value.
- **Remaining blockers:** none — both ready to implement now that their decisions are recorded.

## Slice G13 — Event Match Details (ADR-0168; depends on DR-7's Test-slot policy only for its own verification plan, not implementation)

**Units:** `AU-B3b`, `AU-E2a` — **one implementation, not two**, per ADR-0168's explicit
requirement (the same gap, found independently by two reconciliation passes).

- **Decision authority:** **Decided — ADR-0168 (2026-12-07).** Event matches get a dedicated
  match-level experience with League parity, built on shared Match Details components/lifecycle
  services/canonical match behavior — not an independent Event-specific reimplementation.
- **Production owner:** shared Match Details components (reused), Event's own squad-generation/
  eligibility authorities (unchanged, consulted not reimplemented).
- **What this slice must deliver:** Event match-level navigation/identity, preparation and lineup,
  match execution, completed-match presentation; post-match reporting reuses ARR-0034's existing
  unified shell directly.
- **Test requirements:** parity test against the equivalent League Match Details states; an
  explicit test that Event-specific behavior (squad generation, DB-backed eligibility) is
  consulted through its existing authority, not reimplemented inside the new route.
- **Rollback:** new route/feature; revertible without touching League's existing Match Details.
- **Remaining blockers:** none architectural.

## Decision-gated, not yet sequenceable

`AU-A5` (`DR-12` — an audit requirement, not a product-policy decision; see `DECISION_REGISTER.md`
— run the read-only compatibility-projection audit against production data first to find out
whether a migration is even needed before this unit can be scheduled), `AU-A7b` (a direct product
decision on automated RSVP-deadline behavior — not a `DR`-numbered architectural item, flag to the
product owner directly, not resolved by this remediation), `AU-B4` (historical-pattern half) and
`AU-E3`/`AU-E7` (new-capability halves) — each needs its own technical-design step
(evidence-persistence shape, comparator input, per-window breakdown shape respectively) before it
is independently implementable (F881-02); none are blocked by an open policy decision.

## Operational prerequisite, not a product adoption unit

Slice `DR-7`/ADR-0169 (shared Test-slot ownership) governs the verification infrastructure several
slices above will use (the shared Test slot), but is not itself gated on, or gating, any specific
adoption unit's implementation — it should be scheduled by the team owning
`scripts/test-acceptance/`/`.github/workflows/`, independent of this product-feature sequence.
Gate F does not modify these workflows; this entry exists only so the dependency is not lost.

## Summary dependency order

```
ADR-0163 (G8) ──> ADR-0165 (G9) ──> ADR-0166 (G10, AU-A9 + AU-E8)
                                └──> AU-A6b

G2 (seam, corrected scope) ──> G4 (AU-B1, AU-B4-trivial)

ADR-0160 (decided) ──> G6 (AU-A10/D3, AU-D4)

G5 (#859/#860 fixes) ──> ADR-0171 + ADR-0172 (G11, AU-E4)

ADR-0167 + ADR-0170 (G12) ──> ready now, no further decision needed

ADR-0168 (G13, AU-B3b + AU-E2a) ──> ready now, no further decision needed

G1, G3, G5, G7 ──> independent, ship anytime (sequentially, per repo PR policy)

ADR-0169 (DR-7) ──> operational prerequisite for Test-slot verification, scheduled separately
```

## Recommended first Gate G slice

**Slice G1.** It has zero prerequisites, zero open decisions, and is independently implementable
today. Start with `AU-D2` or `AU-D5` specifically (both explicitly named in `PRODUCTION_
CONTRACTS.md` as the lowest-risk units in the entire programme) to establish the adoption pattern
before taking on the rest of the slice.

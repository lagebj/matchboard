# Dependency Graph — Recommended Gate G Sequence

Ordered by canonical prerequisites, shared reusable components, data/service dependencies, risk,
user-facing value, and independent verifiability — **not** by Gate A→B→C→D→E order, per the brief's
explicit instruction.

## Important caveat before using this sequence

Several `PRESENTATION_REFACTOR` units (`AU-C1`, `AU-C2`) describe defects that the research for
this Gate F pass found **already fixed directly in the real production component**, because the
UI Lab wave's PR edited that real file (e.g. PR #826, #829) — the wave's own "candidate" work and
the production fix were the same commit. Re-verify current `main` before scoping a slice for
these: the remaining work may be nothing more than confirming design conformance, not new
engineering. This register does not re-audit every such claim against today's exact `main` — that
re-check is itself the first step of any slice that touches `AU-C1`/`AU-C2`.

## Slice G1 — Zero-risk presentation adoption (no prerequisites, parallelizable)

**Units:** `AU-A1`, `AU-A2`, `AU-D1a`, `AU-D2`, `AU-D5`, `AU-D6a`, `AU-E1`, `AU-B3a`, `AU-E3` (base
only), `AU-E7` (base only).

- **Why first:** every unit here is `ALREADY_CONFORMANT` or a pure `PRESENTATION_ADOPTION` over
  real, unmodified, already-correct production domain logic. No schema change, no new decision, no
  shared seam needed.
- **Migration risk:** minimal — each is independently revertible (one PR per unit or small batch).
- **Verification:** existing component/unit tests plus a visual conformance check against the
  already-`GOLDEN_PUBLISHED`/`OWNER_APPROVED` design reference.
- **Rollback:** revert the PR; no data migration to unwind.

## Slice G2 — Shared injection-seam prerequisite

**Scope:** give `AssistantCoachHypothesisPanel`, `MatchTacticsPanel`, `PlannedPlayingTimePanel`,
`CoachingIntentSelector`, `MatchFormatOverrideControls`, `CompletedMatchAdvisorPanel`,
`EventMatchLineupPanel`, and `FollowLiveClient` a props-injection alternative to their current
self-fetch/self-mutate pattern (same real data shape either way; existing self-fetching call sites
keep working unmodified).

- **Why here:** named independently by the Gate A, Gate B, and Gate C reconciliation passes as the
  single blocking technical prerequisite for `AU-A8`, `AU-B1`, `AU-B4` (trivial-fact half), and
  indirectly `AU-B5`'s non-lineup-touching parts — doing it once here avoids seven separate ad hoc
  seams.
- **Depends on:** nothing architectural; pure refactor of existing components.
- **Blocks:** `AU-A8`, `AU-B1`, `AU-B4` (trivial-fact).
- **Verification:** existing tests continue to pass unmodified (self-fetch path untouched); new
  injected-state path gets its own test per component.
- **Rollback:** revert; self-fetch remains the only path.

## Slice G3 — Today / Round Board conformance confirmation

**Units:** `AU-C1`, `AU-C2`, `AU-C3a`.

- **Depends on:** nothing new — re-verify the caveat above first.
- **Blocks:** nothing else; `AU-C3b` is a separate decision-gated unit on the same surface.
- **Verification:** the wave's own disclosed defect list, re-checked against current `main`.
- **Rollback:** revert if re-verification finds the fix was not actually applied.

## Slice G4 — Assistant Coach & Match Details adoption (depends on G2)

**Units:** `AU-A8`, `AU-B1`, `AU-B4` (trivial-fact half).

- **Depends on:** Slice G2 (injection seam).
- **Verification:** component renders identically via both self-fetch and injected-state paths.
- **Rollback:** revert; seam stays available for future use even if adoption is rolled back.

## Slice G5 — Disclosed-defect remediation (independent of each other, bundle or split freely)

**Units:** `AU-B2` (#809, #810), `AU-C5a` (confirm cancelled-match guard already landed), `AU-E4`'s
prerequisite fixes (#859, #860), `AU-E5`'s History fix (#862), `AU-E6`'s fix (#865).

- **Depends on:** nothing architectural — each is a plain defect fix with a regression test. `AU-E4`'s
  panel-composition adoption itself additionally needs `DR-10`/`DR-11` resolved (Slice G7), but the
  #859/#860 fixes do not — ship them regardless of when DR-10/DR-11 land.
- **Verification:** one regression test per issue number, named after the issue.
- **Rollback:** revert per-defect; no cross-defect coupling.

## Slice G6 — Player Intelligence domain integration (depends on ADR-0160 implementation)

**Units:** `AU-A10`/`AU-D3` (one capability, two scenario sources — coach-approved primary-position
proposals), `AU-D4` (attribute materiality + per-attribute rebase).

- **Depends on:** no open decision — ADR-0160 already decided this; implementation has simply not
  started. Resolve the `PlayerProfileSuggestion`/ARR-0049 schema-revival-vs-fresh-design question
  ADR-0160 explicitly left open before writing migrations.
- **Migration risk:** real — a schema migration for per-attribute `evidenceCutoverAt` touches
  existing attribute-history data; use expand/contract per ADR-0105 (`docs/development/coding-
  agent-working-session.md`'s "Remote infrastructure discipline" / production-migrations guidance).
- **Verification:** new TDD coverage for the materiality thresholds (ADR-0160's exact numbers) and
  the pending-proposal approve/reject flow; existing automatic non-position attribute mutation
  behavior must remain regression-tested as unaffected.
- **Rollback:** contract-phase migration rollback plan required before this slice starts, per the
  expand/contract discipline.

## Slice G7 — Opponent evidence reconciliation (depends on DR-10, DR-11)

**Units:** `AU-E4` (panel composition, once its prerequisite fixes from G5 are in).

- **Depends on:** `DR-10` (tactical-tendency reconciliation), `DR-11` (score-source reconciliation)
  resolved by the product owner.
- **Verification:** a single reconciled evidence path for both tactical tendency and score, with a
  reconciliation test proving the two previously-independent sources now agree or have a defined
  precedence.
- **Rollback:** revert to the pre-reconciliation dual-source state; no data loss since neither
  source is deleted, only how they're read is changed.

## Slice G8 — Lineup/Selection unification (depends on DR-1)

**Units:** unblocks `AU-A6a`/`AU-A6b`, `AU-B5` (lineup-touching parts), partially unblocks `AU-A9`/
`AU-E8`.

- **Depends on:** `DR-1` (ARR-0051) resolved by the product owner — this is the single highest-
  leverage decision in the entire register; it unblocks or de-risks more downstream work than any
  other item.
- **Migration risk:** highest in this programme — touches every lineup/selection read and write
  path, by design (per `DR-1`'s own consequence analysis).
- **Verification:** every existing caller of both `Selection` and `MatchLineup`/
  `MatchLineupAssignment` audited and migrated or given a defined reconciliation contract;
  regression coverage for the specific previously-confirmed production bug (AI Advisor blind to
  lineup edits).
- **Rollback:** this slice needs its own explicit rollback plan authored at implementation time —
  Gate F does not prescribe one because the resolution shape (merge vs. reconcile vs. derive)
  determines what "rollback" even means here.

## Slice G9 — Concurrency protection (depends on G8)

**Units:** unblocks `AU-A6b`, contributes to `AU-A9`/`AU-E8`.

- **Depends on:** `DR-3`, which itself depends on `DR-1` (Slice G8) naming the canonical model
  first — do not add a revision field to the wrong table.
- **Verification:** a genuine concurrent-edit integration test (two simulated concurrent writers),
  not just a unit test of the comparison logic.
- **Rollback:** additive column; revertible without data loss.

## Slice G10 — Structured proposal capability (depends on G8, G9, and DR-4)

**Units:** `AU-A9` (A10) and `AU-E8` (E08) — **one capability, implemented once**, per the Gate A
reconciliation pass's explicit finding that A10 is E08's direct ancestor.

- **Depends on:** `DR-1` (G8), `DR-3` (G9), `DR-4` (schema ownership) all resolved.
- **What to reuse without reinventing:** E08's validated pipeline shape — the L1–L6 validation
  ladder, the assignment-graph integrity stage, the disposition ladder
  (`UNVERIFIABLE → STALE → INVALID_ALTERNATIVE → INCOMPLETE_ALTERNATIVE → VALID_ALTERNATIVE`), and
  the "provider claims are never authoritative" pattern — all already proven against real canonical
  functions in `docs/ui-lab/gate-e-w7-candidates/`.
- **Verification:** re-run the validation pipeline server-side immediately before any real "Apply"
  action; Event eligibility must be a real call to `assertEligibleEventMatchPlayer()`, never a
  reproduction, unlike the UI Lab version.
- **Rollback:** the "Apply" action should be the last part of this slice shipped, behind a flag if
  needed, since it's the only part with a real mutation side effect — validation-only UI can ship
  and be used (read-only) well before Apply does.

## Slices with no sequencing constraint (schedule by product priority, not dependency)

`AU-A3` (minus A04-S4, which needs `DR-9`), `AU-A4`, `AU-A7a`, `AU-A7b` (needs a direct product
decision, not a `DR` item), `AU-B4` (historical-pattern half — needs its own evidence-persistence
scoping, not blocked by anything else), `AU-C4` (extends ADR-0157/ADR-0155, no open decision —
pure `DOMAIN_INTEGRATION` build), `AU-C5b`, `AU-D1b`, `AU-D6b`, `AU-D6c`, `AU-E2a`/`AU-E2b`,
`AU-E3`/`AU-E7` (new-capability halves).

## Decision-gated, not yet sequenceable

`AU-A5` (`DR-12`), `AU-A3` A04-S4 (`DR-9`), `AU-C3b` (`DR-5`), `AU-B3b`/`AU-E2a` (`DR-6`).

## Summary dependency order

```
DR-1 (G8) ─┬─> DR-3 (G9) ─┬─> DR-4 ─> G10 (AU-A9 + AU-E8)
           │              └─> AU-A6b
           └─> AU-B5 (lineup parts)

G2 (seam) ──> G4 (AU-A8, AU-B1, AU-B4-trivial)

ADR-0160 (decided) ──> G6 (AU-A10/D3, AU-D4)

DR-10 + DR-11 ──> G7 (AU-E4)

G1, G3, G5 ──> independent, ship anytime
```

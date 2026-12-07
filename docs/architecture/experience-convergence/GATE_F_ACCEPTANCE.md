# Gate F Acceptance

**Updated 2026-12-07** as part of the PR #881 remediation that recorded the twelve Gate F
decisions as ADRs, corrected two independent-review findings (F881-01, F881-02), and specified
(without implementing) a third (F881-03). See `DECISION_REGISTER.md` and
`DEPENDENCY_GRAPH.md` for full detail; this document summarizes and gives the final verdict.

## A. Design-authority reconciliation

- **Total designs:** 118 logical scenario IDs across 117 manifest entries (Gate A's `A07-S1/
  A07-S2` entry represents 2 IDs — see `DESIGN_AUTHORITY_REGISTER.md`).
- **Golden published:** 30 (Gate A, release `gate-a-golden-2026-10-16`, independently verified
  via `gh release view`).
- **Golden recorded, not yet published:** 5 (Gate B W1 — `approval.state=APPROVED` in-manifest,
  `releaseStatus=PENDING`).
- **Owner-approved, tool-verified:** 21 (Gate B W2–W5, Gate C W1 — direct `visual-authority:status`
  run, PR_COMMENT-sourced).
- **Owner-approved, manually reconstructed (`OWNER_APPROVED*`), explicitly provisional:** 53
  (Gate C W2–W3, all of Gate D, all of Gate E) — the live tool reports these `UNVERIFIABLE` due
  to missing `sourcePr` manifest metadata (`DR-8`). **These are not equivalent in confidence to
  tool-verified states** (F881-03 correction): they are evidence-backed reconstructions from the
  real PR-comment ledger, not independently fingerprint-reverified. They remain provisional until
  `DR-8`'s cross-PR provenance remediation ships and re-verifies them, or until a PR that actually
  touches the scenario lets the live gate settle it fresh.
- **Stale:** 9 (Gate A's A07 ×6, A10 ×3 — golden-published 2026-10-16, invalidated by a later
  componentOwner change, no fresh `/visual-approve` since).
- **Candidate with zero approval evidence:** 0.
- **Exact evidence references:** every row in `DESIGN_AUTHORITY_REGISTER.md`'s per-gate tables;
  the release verification command and PR #867 scope analysis are both reproduced inline in that
  document, not merely asserted.

## B. Production adoption assessment

43 adoption units identified across Gates A–E (`PRODUCTION_ADOPTION_MATRIX.md`). Classification
tag counts (a unit may carry more than one tag):

| Classification | Count | Notable examples |
|---|---:|---|
| `ALREADY_CONFORMANT` | 16 | `AU-A1`, `AU-A8` (corrected 2026-12-07, see F881-01), `AU-D2`, `AU-D5`, `AU-D6a`, `AU-D6c` (corrected/retracted), `AU-E1`, `AU-B3a`, `AU-C1`, `AU-C2`, `AU-B5` (live reporting), `AU-E3`/`AU-E7` (base) |
| `PRESENTATION_ADOPTION` | 11 | `AU-A2`, `AU-A3` (5 of 6 sub-cases), `AU-A7a`, `AU-B1`, `AU-C5a`, `AU-D5`, `AU-E4` (panel), `AU-E6` |
| `PRESENTATION_REFACTOR` | 9 | `AU-A4`, `AU-A5`, `AU-C3a`, `AU-E2b`, `AU-E5` |
| `DOMAIN_INTEGRATION` | 6 | `AU-A10`/`AU-D3`, `AU-D4`, `AU-C4` |
| `NEW_CAPABILITY` | 13 | `AU-A7b`, `AU-A9`/`AU-E8`, `AU-B3b`/`AU-E2a`, `AU-B4` (historical-pattern), `AU-C5b`, `AU-D1b`, `AU-D6b`, `AU-E3`/`AU-E7` (new halves) |
| `POLICY_DECISION_REQUIRED` | 9 | `AU-A3` (S4), `AU-A6b`, `AU-A9`/`AU-E8`, `AU-C3b`, `AU-B3b`/`AU-E2a` — **note:** every one of these now has its decision *recorded* (ADR-0163 through ADR-0172); this tag means "implementation depends on a decision," not "the decision is still open." See Decision Consolidation (§D below) for which are fully ready to implement now vs. still need engineering sequencing. |
| `APPROVAL_REQUIRED` | 0 | — |

**Major examples of existing-capability reuse found:**

- Gate A/E's structured-proposal designs (`AU-A9`, `AU-E8`) both reuse the exact same real,
  unmodified `src/domain/positions/*` suitability/matching functions and `src/lib/selection/*`
  eligibility functions — zero new domain logic needed for validation, only for the proposal
  schema and its application path.
- Gate C's Today/Round Board waves (`AU-C1`, `AU-C2`) found and fixed real production defects
  directly in the live components they were reconciling against.
- `AU-D5` (evidence lineage) and `AU-D6a` (Assistant Coach hypothesis panel) both adopt directly
  over already-correct, already-shipped backend logic with zero domain gap.
- **Two corrections made during Gate F's own synthesis and remediation, not during any individual
  reconciliation pass:**
  1. (Original Gate F pass) `AU-A10` (A11) was initially flagged `APPROVAL_REQUIRED` against
     ADR-0139 by one research pass; reconciling it against a second pass's discovery of
     ADR-0160 showed that decision already resolved it in A11's favor — reclassified to
     `DOMAIN_INTEGRATION`.
  2. (This remediation, F881-01) `AU-A8` and `AU-D6c` wrongly claimed
     `AssistantCoachHypothesisPanel`'s promote/dismiss actions were simulated and needed a new
     injection seam. Both the seam and the real, persisting actions already exist in production.
     Reclassified to `ALREADY_CONFORMANT`.

## C. Dependencies — recommended Gate G sequence

See `DEPENDENCY_GRAPH.md` in full (rebuilt 2026-12-07 to reflect all twelve recorded decisions).
Summary: every `POLICY_DECISION_REQUIRED` unit now has its decision recorded as an ADR; none
remain blocked on an undecided product-architecture question. Real engineering sequencing
remains: Slice G8 (ADR-0163's consistency contract) is the highest-leverage remaining
*implementation* dependency — it gates Slice G9 (concurrency, ADR-0165) and Slice G10 (structured
proposals, ADR-0166). The first implementable Gate G slice (G1, zero prerequisites, zero open
decisions) is 11 adoption units (6 already-conformant verification-only, 3 real presentation
adoption, 2 base-surface-only sub-units — see `DEPENDENCY_GRAPH.md` Slice G1 for the breakdown),
including `AU-A8` following its 2026-12-07 correction.

## D. Decision consolidation (DR-1 through DR-12)

| # | Approved disposition | Governing ADR/contract | Related ARR | Implementation status | Remaining engineering prerequisites |
|---|---|---|---|---|---|
| DR-1 | Selection/MatchLineup stay distinct, bound by an enforced consistency contract | ADR-0163 | ARR-0051 (`Dispositioned`) | Not started | Consistency-contract enforcement at every lineup-mutation boundary; existing-data reconciliation (Slice G8) |
| DR-2 | `ActualPositionInterval` is canonical | ADR-0164 | ARR-0052 (`Dispositioned`) | Not started | Audit and migrate `position-exposure.ts`/`sporting-level-recording.ts` consumer by consumer |
| DR-3 | Optimistic concurrency on planning aggregates | ADR-0165 | — | Not started | Depends on Slice G8 landing first (revision field on the correct model) |
| DR-4 | Planning domain owns the structured-proposal contract; A10/E08 ship as one capability | ADR-0166 | — | Not started | Depends on Slices G8+G9; reuse E08's validated pipeline shape |
| DR-5 | Round Board stays assignment-only; Lineup owns exact placement | ADR-0167 | — | **Effectively complete** — required navigation affordance already shipped | Confirm existing "Open Lineup →" meets approved design (Slice G12) |
| DR-6 | Event gets a dedicated match-level experience, reusing shared components | ADR-0168 | Issue #696 | Not started | Build the route (Slice G13); one implementation for `AU-B3b`+`AU-E2a` |
| DR-7 | Active Test-slot ownership must not be silently preempted (Option A) | ADR-0169 | ARR-0057 (`Dispositioned`) | Not started | Update `deploy-test-baseline.sh`/`visual-review-deploy.yml`; close issues #871–#874 |
| DR-8 | Cross-PR approval-provenance remediation (engineering, not policy) | — (specification only, `DECISION_REGISTER.md`) | — | Specified, not implemented | File as a GitHub issue; implement cross-PR resolver per the 8-point spec |
| DR-9 | Conflicting evidence is displayed with provenance, never fabricated into consensus | ADR-0170 | — | Not started | Build the unresolved-conflict presentation for `AU-A3` A04-S4 (Slice G12) |
| DR-10 | One canonical opponent-evidence interpretation, multiple presentations | ADR-0171 | ARR-0055 (`Dispositioned`) | Not started | Reconcile `opponent-context.ts`/`playing-style-query.ts` (Slice G11) |
| DR-11 | Canonical match results take precedence for opponent score | ADR-0172 | ARR-0056 (`Dispositioned`) | Not started | Update `buildOpponentContext()`/`getOpponentHistory()`; fixes issue #859 (Slice G11) |
| DR-12 | Audit before migration for 24-code position data | — (audit requirement recorded in `DECISION_REGISTER.md`; deliberately not an ADR per the product owner's instruction) | — | Not started | Run the read-only compatibility-projection audit before scoping `AU-A5` |

No decision was made on the product owner's behalf beyond what was explicitly approved in the
PR #881 remediation brief; this table records dispositions already decided, it does not decide
anything new.

## E. Independent review remediation

### F881-01 — Incorrect Assistant Coach capability inventory

- **Confirmed underlying problem:** `AU-A8` and `AU-D6c` claimed `AssistantCoachHypothesisPanel`'s
  promote/dismiss actions were simulated and that the panel needed a new props-injection seam.
  Both claims were false, confirmed by direct reads of `assistant-coach-hypothesis-panel.tsx`,
  `assistant-coach-actions.ts`, and `players/[playerId]/page.tsx` (lines 378, 466) on 2026-12-07.
- **Changed documentation:** `PRODUCTION_ADOPTION_MATRIX.md` (`AU-A8` row reclassified
  `ALREADY_CONFORMANT`; `AU-D6c` row marked retracted/merged into `AU-D6a`; `AU-B4`/`AU-B1`
  cross-references corrected to distinguish `AssistantCoachHypothesisPanel` from the genuinely
  still-unseamed `CompletedMatchAdvisorPanel`); `PRODUCTION_CONTRACTS.md` (`AU-A8`, `AU-D6a`,
  `AU-D6c`, `AU-B4` entries rewritten with correction records); `DEPENDENCY_GRAPH.md` (rebuilt:
  `AU-A8` moved from Slice G4 to Slice G1; Slice G2's scope corrected to remove
  `AssistantCoachHypothesisPanel`).
- **Corrected interpretation:** the panel, its data loader, and its real persisting actions are
  already fully wired together in production exactly as the approved A05/A08/D03/D06 designs
  demonstrate. No further engineering is required for this capability.
- **Evidence the finding is closed:** cited file paths and line numbers above; the correction is
  traceable in both `PRODUCTION_ADOPTION_MATRIX.md` and `PRODUCTION_CONTRACTS.md` rather than
  silently deleted.

### F881-02 — Incomplete technical contracts

- **Confirmed underlying problem:** `AU-B4` (historical-pattern half), `AU-E3` (comparator half),
  and `AU-E7` (per-window breakdown half) were classified `NEW_CAPABILITY` with acceptance
  criteria that deferred all actual design ("needs a new evidence-persistence design," "needs a
  real prior-season input," "needs its own data-shape design") while `GATE_F_ACCEPTANCE.md`
  implied the full inventory was implementation-ready.
- **Changed documentation:** `PRODUCTION_CONTRACTS.md` — each of the three now has an explicit
  "requires further technical design, not independently implementable as written" readiness
  state, naming exactly what must be specified (storage shape, source of records, retention,
  read path for `AU-B4`; comparison target, compared fields, data-availability behavior, extension
  shape for `AU-E3`; windowing definition, breakdown shape, insufficient-data behavior for
  `AU-E7`) and confirming none is blocked by an open architectural or policy decision.
- **Corrected interpretation:** these three remain real, legitimate `NEW_CAPABILITY` adoption
  units — the correction is to their *readiness state*, not their existence. They are explicitly
  named prerequisites in `DEPENDENCY_GRAPH.md`'s "Decision-gated, not yet sequenceable" section
  rather than left implicitly schedulable.
- **Evidence the finding is closed:** `PRODUCTION_CONTRACTS.md`'s rewritten entries for all three
  units; `DEPENDENCY_GRAPH.md`'s explicit callout that no Gate G slice should be scheduled against
  them until their named design questions are answered.

### F881-03 — Approval-provenance safety

- **Confirmed underlying problem:** the original Gate F pass's `DR-8` proposed backfilling
  `sourcePr` on 53 manifests as if that alone would make `visual-authority:status` correct,
  without accounting for cross-PR approval comments or fingerprint-currency verification.
- **Changed documentation:** `DECISION_REGISTER.md`'s `DR-8` rewritten as a full technical
  remediation specification (authoritative source, historical revision verification, cross-PR
  decision ordering, rejection precedence, scenario-specific scope, fingerprint preservation,
  missing-evidence handling, regression cases) grounded in a direct read of
  `status-report.mjs`/`run-gate.mjs`/`fingerprint.mjs`'s actual fingerprint computation (confirmed:
  both real call sites hash only `componentOwners` file content, never manifest JSON directly;
  `fingerprint.mjs`'s broader manifest-inclusive scaffolding is currently unused dead code or an
  unfinished feature — either way, not something a backfill could safely assume is inert forever).
  `DESIGN_AUTHORITY_REGISTER.md` updated to make every `OWNER_APPROVED*` entry's provisional
  status explicit and non-equivalent to a tool-verified state.
- **Corrected interpretation:** fixing the retrospective reporter requires real cross-PR
  provenance resolution and fingerprint re-verification, not a metadata edit. No approval resolver
  or manifest was changed by this PR — the specification is recorded for future implementation.
- **Evidence the finding is closed:** `DECISION_REGISTER.md`'s rewritten `DR-8`; the live,
  PR-scoped gate was independently confirmed unaffected by this gap throughout (it was never the
  safety-relevant mechanism).

## F. Final Gate F verdict

**GATE F COMPLETE WITH BLOCKED CONTRACTS** (verdict retained from the original pass; contract
inventory remains complete and no adoption unit is missing from it).

Every one of the twelve originally-open architectural/policy decisions is now recorded as an
ADR (or, for `DR-8`/`DR-12`, correctly recorded as an engineering/audit item rather than a new
ADR, per the product owner's explicit instruction). This does **not** mean every adoption unit is
ready for Gate G today: real implementation sequencing remains (Slices G8→G9→G10 in particular),
two independent-review findings required real documentation corrections (F881-01, F881-02), and
one (F881-03) required replacing an insufficient remediation proposal with a sound one. The
verdict is unchanged from the original pass because a decision being recorded is explicitly not
the same as it being implemented — this document, consistent with the product owner's own
framing, does not claim completing this remediation makes Matchboard visually converged in
production, nor does it authorize Gate G implementation to begin without each slice's own
sequencing being respected.

## Full 13-point acceptance checklist

| # | Criterion | Status |
|---|---|---|
| 1 | Every Gate A–E design entry accounted for | ✅ 118/118 in `DESIGN_AUTHORITY_REGISTER.md` |
| 2 | Approval evidence independently reconciled | ✅ tool run + manual ledger reconstruction, methodology disclosed, provisional status now explicit (F881-03) |
| 3 | No unapproved design misrepresented as golden | ✅ states kept distinct throughout; PR #867's approval scope precisely bounded |
| 4 | Every adoption unit maps to a real production target | ✅ real file paths cited, or explicit "does not exist" finding |
| 5 | Existing functionality distinguished from missing | ✅ corrected for Assistant Coach (F881-01); otherwise unchanged |
| 6 | Canonical domain ownership documented | ✅ component owners + governing ADRs/ARRs cited per unit |
| 7 | Every material new capability has an explicit contract | ✅ complete where specifiable; explicitly marked "requires further design" where not (F881-02), never silently presented as ready |
| 8 | Unresolved decisions identified | ✅ `DR-1`..`DR-12`, all now recorded with ADRs (or correctly left as engineering items) |
| 9 | Dependencies sufficient to sequence Gate G | ✅ `DEPENDENCY_GRAPH.md` rebuilt against the decided architecture |
| 10 | Acceptance criteria testable | ✅ per-unit, named-issue or named-test criteria where applicable; vague criteria replaced with named design prerequisites where a unit wasn't ready (F881-02) |
| 11 | No unexplained conflicts with active ADRs | ✅ the one apparent conflict found (`AU-A10` vs. ADR-0139) is explained and resolved via ADR-0160; no new conflicts introduced by ADR-0163–0172 |
| 12 | First Gate G slice independently implementable | ✅ Slice G1, zero prerequisites, zero open decisions |
| 13 | Documentation/validation checks pass | ✅ `terminology:check`, `docs:check` both pass (re-run 2026-12-07) |

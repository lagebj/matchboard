# Gate F Acceptance

## A. Design-authority reconciliation

- **Total designs:** 118 logical scenario IDs across 117 manifest entries (Gate A's `A07-S1/
  A07-S2` entry represents 2 IDs — see `DESIGN_AUTHORITY_REGISTER.md`).
- **Golden published:** 30 (Gate A, release `gate-a-golden-2026-10-16`, independently verified
  via `gh release view`).
- **Golden recorded, not yet published:** 5 (Gate B W1 — `approval.state=APPROVED` in-manifest,
  `releaseStatus=PENDING`).
- **Owner-approved, tool-verified:** 21 (Gate B W2–W5, Gate C W1 — direct `visual-authority:status`
  run, PR_COMMENT-sourced).
- **Owner-approved, manually reconstructed (`OWNER_APPROVED*`):** 53 (Gate C W2–W3, all of Gate D,
  all of Gate E) — the live tool reports these `UNVERIFIABLE` due to missing `sourcePr` manifest
  metadata (`DR-8`); this register reconstructed each from the actual GitHub PR-comment ledger and
  cites the exact PR/revision per scenario.
- **Stale:** 9 (Gate A's A07 ×6, A10 ×3 — golden-published 2026-10-16, invalidated by a later
  componentOwner change, no fresh `/visual-approve` since).
- **Candidate with zero approval evidence:** 0.
- **Exact evidence references:** every row in `DESIGN_AUTHORITY_REGISTER.md`'s per-gate tables;
  the release verification command and PR #867 scope analysis are both reproduced inline in that
  document, not merely asserted.

## B. Production adoption assessment

43 adoption units identified across Gates A–E (`PRODUCTION_ADOPTION_MATRIX.md`):

| Classification | Count | Notable examples |
|---|---:|---|
| `ALREADY_CONFORMANT` (in full or in part) | 15 | `AU-A1`, `AU-D2`, `AU-D5`, `AU-E1`, `AU-B3a`, `AU-D1a`, `AU-D6a`, `AU-C1`, `AU-C2`, `AU-B5` (live reporting), `AU-E3`/`AU-E7` (base) |
| `PRESENTATION_ADOPTION` | 9 | `AU-A2`, `AU-A3` (5 of 6 sub-cases), `AU-A7a`, `AU-B1`, `AU-B3a`, `AU-C5a`, `AU-D5`, `AU-E4` (panel), `AU-E6` |
| `PRESENTATION_REFACTOR` | 6 | `AU-A4`, `AU-A5`, `AU-C3a`, `AU-E2b`, `AU-E5` |
| `DOMAIN_INTEGRATION` | 7 | `AU-A10`/`AU-D3`, `AU-D4`, `AU-C4`, `AU-D6c` |
| `NEW_CAPABILITY` | 11 | `AU-A7b`, `AU-A9`/`AU-E8`, `AU-B3b`/`AU-E2a`, `AU-B4` (historical-pattern), `AU-C5b`, `AU-D1b`, `AU-D6b`, `AU-E3`/`AU-E7` (new halves) |
| `POLICY_DECISION_REQUIRED` | 6 | `AU-A3` (S4), `AU-A6b`, `AU-A9`/`AU-E8`, `AU-C3b`, `AU-B3b`/`AU-E2a` |
| `APPROVAL_REQUIRED` | 0 (reclassified — see below) | — |

Several units carry more than one classification where the brief's own "break into separate
adoption units" instruction applied — counted once per distinct classification tag they carry.

**Major examples of existing-capability reuse found** (the brief specifically asked for these):

- Gate A/E's structured-proposal designs (`AU-A9`, `AU-E8`) both reuse the exact same real,
  unmodified `src/domain/positions/*` suitability/matching functions and `src/lib/selection/*`
  eligibility functions — zero new domain logic needed for validation, only for the proposal
  schema and its application path.
- Gate C's Today/Round Board waves (`AU-C1`, `AU-C2`) found and fixed real production defects
  directly in the live components they were reconciling against — the clearest evidence in this
  programme that "UI Lab candidate" and "production code" are not always two different things.
- `AU-D5` (evidence lineage) and `AU-D6a` (Assistant Coach hypothesis panel) both adopt directly
  over already-correct, already-shipped backend logic with zero domain gap.
- **One finding reclassified a unit during Gate F's own cross-gate synthesis, not during either
  individual reconciliation pass:** the Gate A pass flagged `AU-A10` (A11) as `APPROVAL_REQUIRED`
  for conflicting with ADR-0139; the Gate D pass separately discovered ADR-0160 (which the Gate A
  pass had no visibility into). Reconciling both shows ADR-0160 already decided exactly this
  question in A11's favor — `AU-A10` is `DOMAIN_INTEGRATION`, not a new architecture conflict. This
  is the one correction this document set makes to its own research passes' initial conclusions.

## C. Dependencies — recommended Gate G sequence

See `DEPENDENCY_GRAPH.md` in full. Summary: `DR-1` (ARR-0051, Selection vs. MatchLineup ownership)
is the single highest-leverage open decision — it gates the concurrency-protection slice (`DR-3`)
and the structured-proposal slice (`DR-4`), which together cover 4 of the 6
`POLICY_DECISION_REQUIRED` units. The first implementable Gate G slice (G1, zero prerequisites) is
10 adoption units of pure presentation adoption over already-correct production domain logic.

## D. Architectural decisions requiring owner input

Twelve items, `DR-1` through `DR-12` in `DECISION_REGISTER.md`. The three with the widest blast
radius: `DR-1` (blocks 5 adoption units directly, more transitively via `DR-3`/`DR-4`), `DR-4`
(structured-proposal schema ownership — blocks the single largest `NEW_CAPABILITY` surface in the
programme), `DR-10`/`DR-11` (opponent evidence reconciliation — the only decisions blocking a unit
that otherwise has zero technical blockers, `AU-E4`). None of the twelve were resolved by this
Gate F pass — resolving them is explicitly out of scope (a specification phase does not also
authorize itself to make the decisions it identifies).

## E. Verification

- `npm run terminology:check` — pass (`✓ No terminology violations found.`).
- `npm run docs:check` — pass (`✓ No documentation issues found.`).
- No production code, schema, or UI changed — `npm run lint`/`typecheck`/`test`/`build` are not
  applicable to this PR's diff (docs-only) and were not run as a gate for that reason, consistent
  with "do not deploy to shared Test merely to publish specifications."
- `git status --short` / `git ls-files --others --exclude-standard` reviewed before finalizing —
  only the intended 7 files under `docs/architecture/experience-convergence/` are new; no stray
  scratch files (a stray CSV produced by an earlier out-of-scope research-fork attempt was found
  and deleted before this check — see this document's own research process, not a product defect).
- PR URL: filled in once opened (see the delivery workflow in the accompanying PR description).

## F. Final Gate F verdict

**GATE F COMPLETE WITH BLOCKED CONTRACTS.**

The contract inventory is complete: every Gate A–E design entry is accounted for in
`DESIGN_AUTHORITY_REGISTER.md`, every adoption unit maps to a real production target or an
explicit "no production target exists" finding in `PRODUCTION_ADOPTION_MATRIX.md`/
`PRODUCTION_CONTRACTS.md`, and the Gate G sequence in `DEPENDENCY_GRAPH.md` is sufficient to start
implementation immediately on Slice G1 with zero open decisions. Twelve identified adoption units,
however, require an outstanding owner decision (`DR-1` through `DR-12`) or — for 9 Gate A scenario
IDs — a fresh `/visual-approve` before their design authority is current again. This verdict
reflects that mix precisely: **not** `GATE F INCOMPLETE` (nothing is missing from the inventory
itself), and **not** unconditional `GATE F COMPLETE` (real adoption units cannot proceed without
real decisions this phase correctly declines to make on the owner's behalf).

Completing Gate F does not make Matchboard visually converged in production — that is Gate G's
outcome, authorized decision-by-decision and slice-by-slice, never wholesale by this document set.

## Full 13-point acceptance checklist

| # | Criterion | Status |
|---|---|---|
| 1 | Every Gate A–E design entry accounted for | ✅ 118/118 in `DESIGN_AUTHORITY_REGISTER.md` |
| 2 | Approval evidence independently reconciled | ✅ tool run + manual ledger reconstruction, methodology disclosed |
| 3 | No unapproved design misrepresented as golden | ✅ `GOLDEN_PUBLISHED`/`GOLDEN_RECORDED`/`OWNER_APPROVED`/`INVALID_OR_STALE` kept distinct throughout; PR #867's approval scope precisely bounded, not over-read |
| 4 | Every adoption unit maps to a real production target | ✅ real file paths cited, or explicit "does not exist" finding |
| 5 | Existing functionality distinguished from missing | ✅ per-unit `ALREADY_CONFORMANT` vs. `NEW_CAPABILITY` calls |
| 6 | Canonical domain ownership documented | ✅ component owners + governing ADRs/ARRs cited per unit |
| 7 | Every material new capability has an explicit contract | ✅ `PRODUCTION_CONTRACTS.md`; smaller `NEW_CAPABILITY` units get proportionately shorter but still testable contracts |
| 8 | Unresolved decisions identified | ✅ `DR-1`..`DR-12` |
| 9 | Dependencies sufficient to sequence Gate G | ✅ `DEPENDENCY_GRAPH.md` |
| 10 | Acceptance criteria testable | ✅ per-unit, named-issue or named-test criteria where applicable |
| 11 | No unexplained conflicts with active ADRs | ✅ the one apparent conflict found (`AU-A10` vs. ADR-0139) is explained and resolved via ADR-0160 |
| 12 | First Gate G slice independently implementable | ✅ Slice G1, zero prerequisites |
| 13 | Documentation/validation checks pass | ✅ `terminology:check`, `docs:check` both pass |

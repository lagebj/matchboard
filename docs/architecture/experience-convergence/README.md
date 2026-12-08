# Experience Convergence — Gate F

Gate F converts the Gates A–E UI Lab design programme into authoritative, evidence-backed
production implementation contracts. It is a specification and readiness phase only: it does
**not** authorize Gate G production implementation, does not promote any candidate to golden
status, and does not change production UI, schema, or business logic.

**2026-12-07 remediation note:** the twelve decisions this document set originally left open in
`DECISION_REGISTER.md` have since been explicitly approved by the product owner and recorded as
ADR-0163 through ADR-0172 (`docs/adr/`), with the affected ARRs (`ARR-0051`, `ARR-0052`,
`ARR-0055`, `ARR-0056`, `ARR-0057`) updated to `Dispositioned`. This same pass corrected two
factual errors an independent review found (`F881-01`: `AU-A8`/`AU-D6c` wrongly claimed
Assistant Coach promote/dismiss was simulated — it is real and already shipped; `F881-02`: three
`NEW_CAPABILITY` contracts had vague acceptance criteria masquerading as implementation-ready) and
replaced an insufficient tooling-remediation proposal with a sound one (`F881-03`, `DR-8`). See
`GATE_F_ACCEPTANCE.md` §D/§E for the full decision-consolidation and remediation record.

Read this file first, then the document that matches what you need:

| Document | Answers |
|---|---|
| [`DESIGN_AUTHORITY_REGISTER.md`](./DESIGN_AUTHORITY_REGISTER.md) | For each of the 118 Gate A–E scenario IDs: is it approved, by whom, at what revision, and is that approval still current? |
| [`PRODUCTION_ADOPTION_MATRIX.md`](./PRODUCTION_ADOPTION_MATRIX.md) | For each adoption unit: does production already do this? What exists, what's missing, what classification of work remains? |
| [`PRODUCTION_CONTRACTS.md`](./PRODUCTION_CONTRACTS.md) | For each adoption unit: the precise domain/technical contract and acceptance criteria a Gate G agent would implement against. |
| [`DEPENDENCY_GRAPH.md`](./DEPENDENCY_GRAPH.md) | What order should Gate G slices ship in, and what blocks what? |
| [`DECISION_REGISTER.md`](./DECISION_REGISTER.md) | Which architectural/policy decisions are still open, and what do they block? |
| [`GATE_F_ACCEPTANCE.md`](./GATE_F_ACCEPTANCE.md) | Is Gate F complete, and under what verdict? |
| [`GATE_G_STATUS.md`](./GATE_G_STATUS.md) | Which Gate G adoption units have actually been implemented, and what did each PR do? |

## Source authority used by this programme

1. **This document set is the Gate F record.** It does not override `AGENTS.md`, `features/matchboard.feature`, `docs/adr/`, or `docs/arr/` — it cites them.
2. **No normative Gate F specification exists in a repository-accessible (committed) location.** A local, `.gitignore`-excluded planning archive (`.matchboard-work/`, see `.gitignore:111`) contains historical Gates A–E planning bundles — including a `programme_v054/` directory with its own golden-authority and register conventions — but per `docs/README.md`'s "What does NOT belong here" (implementation plans, handover documents) this is uncommitted scratch material, not visible to any other clone, session, or agent. It was read only as historical context, at the same evidentiary tier as `docs/ui-lab/gate-a-w5-convergence/PRODUCTION_OWNER_AND_GATE_B_HANDOFF.md`, never as authority. Per the Gate F brief's own instruction ("if one does not exist, use this instruction as the explicit Gate F scope"), the brief itself is this program's scope definition.
3. **The Visual Authority Gate's own resolution algorithm (`scripts/visual-authority/`, ADR-0159) is the authority on approval state**, not any single manifest's `approval` field (which per ADR-0159 Stage B is written by `promote-to-golden.mjs` and is optional — `approval: null` is never evidence of absence). `DESIGN_AUTHORITY_REGISTER.md` documents exactly how each scenario's effective state was established and where that method has a known limitation.

## Methodology (for traceability)

1. **Design authority** was established in three layers, documented per scenario in the register:
   - Direct execution of `npm run visual-authority:status -- --gate <A|B|C|D|E>` (2026-12-07, against `main` @ `8df2a31f7`) — authoritative wherever it resolves a non-`UNVERIFIABLE` state.
   - For scenarios it reports `UNVERIFIABLE` (missing `sourcePr` manifest metadata — see Decision Register item on this), manual reconstruction from the full GitHub PR-comment approval ledger across every Gates B–E PR (`gh pr view <n> --json comments`), applying the same unscoped/scoped resolution rule `resolve-approval.mjs` uses (`scripts/visual-authority/resolve-approval.mjs`'s `unscopedScenarioIds`), taking the most recent applicable comment.
   - Cross-checked against each manifest's own `approval` field (`GOLDEN_RECORDED`/`GOLDEN_PUBLISHED` evidence, where `promote-to-golden.mjs` has actually run) and, where a release tag is claimed, independently verified against the real GitHub Release (`gh release view`).
2. **Production reconciliation** was established by reading each Gate's manifests (`componentOwners`, `knownGaps`, `experienceContractRef`) and independently inspecting the current `src/` tree, `prisma/schema.prisma`, and governing ADRs/ARRs — not by trusting any wave's own self-reported `CURRENT_STATE_AUDIT.md` without a corroborating code read.
3. **Architectural authority** (ADRs/ARRs/issues) was re-read from the files in `docs/adr/`/`docs/arr/` directly against HEAD, not from this conversation's prior memory of them — several corrections to stale assumptions are called out explicitly in `DECISION_REGISTER.md`.

## What Gate F found, in one paragraph

Design authority is far more advanced than "candidate manifests with `approval: null`" suggests:
118 of 118 logical scenario IDs across Gates A–E have at least one real owner approval somewhere
in the PR-comment ledger; Gate A (39 IDs) is fully `GOLDEN_RECORDED` and published to a real
GitHub Release, and Gate B W1 (5 IDs) is `GOLDEN_RECORDED`. Nine Gate A scenario IDs (the A07
lineup-concurrency and A10 structured-proposal states) have gone stale since golden publication
and need a fresh `/visual-approve`. Production reconciliation shows the opposite risk in the other
direction: several designs that look like pure visual refreshes (Gate A themes 1, 2, 4, 9-S6;
Gate B themes 1–4; most of Gate C W1) are in fact `ALREADY_CONFORMANT` or `PRESENTATION_ADOPTION`
against real, already-correct production domain logic, while others that look similarly
"just UI" (A10/A11 structured proposals, A07/A09 concurrency and quick-add, C07 Assistant Coach
fallback, E08 structured squad proposal) have **no production domain support at all** and are
blocked on genuine, named architectural decisions. See `GATE_F_ACCEPTANCE.md` for the full verdict.

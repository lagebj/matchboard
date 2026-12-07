# Decision Register

The authoritative record of the twelve Gate F architectural/policy decisions and their
implementation status. **All twelve were explicitly approved by the product owner on 2026-12-07**
and are recorded as ADR-0163 through ADR-0172 (`DR-8` and `DR-12` excepted — see their entries for
why those two deliberately have no ADR). This register does not reopen or reinterpret any of
them; it exists to track what each decision requires for implementation and which adoption units
and Gate G slices it affects.

**Read this correctly:** `DECIDED` means the architecture/policy question has an approved answer
— it does **not** mean implemented. "Implementation status: not started" is an engineering state,
not a reopened policy question. `ENGINEERING_REMEDIATION` (DR-8) and `AUDIT_REQUIRED` (DR-12)
were deliberately not turned into ADRs because they are not product-policy decisions — doing so
would misrepresent routine engineering/audit work as something requiring the product owner's
architectural sign-off a second time.

## DR-1 — Selection vs. MatchLineup ownership

1. **Subject:** which model owns "who's playing" a League match.
2. **Status:** `DECIDED`.
3. **Approved disposition:** `Selection` and `MatchLineup` remain two distinct models, bound by an
   enforced consistency contract. `Selection` owns League squad participation/selection,
   selection role, eligibility and movement-related selection state, and planning/finalization
   state tied to squad membership. `MatchLineup` owns tactical formation, exact formation slots,
   on-pitch assignments, and tactical placement of selected participants. No third model.
4. **Governing ADR:** ADR-0163.
5. **Existing behavior vs. target behavior:** today, `MatchLineupAssignment.playerId` is not
   validated against the match's `Selection` rows — a coach can assign a player to a formation
   slot with no corresponding `Selection` row at all, and neither UI surfaces the conflict
   (ARR-0051's original finding). Target: a lineup assignment may only reference a participant who
   is currently selected and eligible for that match per the applicable existing authority; a
   mutation that would violate this is rejected at the lineup-mutation boundary, never silently
   allowed.
6. **Implementation status:** not started.
7. **Remaining engineering prerequisites:** enforcement at every lineup-mutation boundary;
   existing-data reconciliation over assignments created before the contract existed; a defined,
   visible behavior for an assignment that becomes invalid after the fact (never silently dropped
   or left in place); the transaction boundary this enforcement runs inside (sequenced with DR-3's
   concurrency work, not independently).
8. **Affected adoption units / Gate G slices:** `AU-A6a`, `AU-A6b`, `AU-A9`, `AU-B5` (lineup-touching
   parts); Slice G8 (`DEPENDENCY_GRAPH.md`). ARR-0051 updated to `Dispositioned`.
9. **Previously considered alternatives** (recorded for rationale, not as live options): (a) make
   one model canonical and the other a derived/read view — rejected as the cleanest long-term
   option but requiring a real data migration touching every lineup/selection read and write path;
   (c) merge into one model with a migration — rejected as the most disruptive option. The
   approved disposition is option (b) from this original analysis.

## DR-2 — Canonical realised-position evidence

1. **Subject:** which persisted representation of "what position did this player actually play"
   is authoritative.
2. **Status:** `DECIDED`.
3. **Approved disposition:** `ActualPositionInterval` is canonical for all new consumers.
   `PostMatchPlayerActual.actualPositions` may remain temporarily as a derived compatibility
   snapshot but must not be treated as independent authority by any new consumer.
4. **Governing ADR:** ADR-0164.
5. **Existing behavior vs. target behavior:** today, three different code paths compute or read
   "positions actually played" — some from the canonical interval table, some from the derived
   JSON snapshot, with no enforced agreement between them (ARR-0052's original finding). Target:
   every new reader goes through `ActualPositionInterval` (directly or via `position-usage-
   history.ts`/`get-player-match-history.ts`'s existing helpers).
6. **Implementation status:** not started.
7. **Remaining engineering prerequisites:** audit and migrate `position-exposure.ts` and
   `sporting-level-recording.ts` (the two direct-snapshot readers) consumer by consumer, with
   verification at each step; a separate future decision (not ADR-0164) on whether
   `actualPositions` is ultimately removed, kept read-only, or retained for a narrower purpose.
8. **Affected adoption units / Gate G slices:** none in Gates A–D confirmed (all current readers
   already use the canonical side); relevant to Gate E's E08-adjacent exact-slot contracts once
   scheduled. ARR-0052 updated to `Dispositioned`.

## DR-3 — Optimistic concurrency on planning mutations

1. **Subject:** whether and how to detect concurrent edits to lineup/selection state.
2. **Status:** `DECIDED`.
3. **Approved disposition:** detect and reject stale planning mutations using explicit
   revision/version semantics on the aggregate DR-1/ADR-0163 names canonical for each concern —
   not a schema-wide revisioning effort.
4. **Governing ADR:** ADR-0165.
5. **Existing behavior vs. target behavior:** today, neither `Selection` nor
   `MatchLineupAssignment` carries a revision/version/fingerprint field (`prisma/schema.prisma`,
   confirmed) — every "apply this change" UI can only illustrate a conflict, never detect one.
   Target: a coach's change never silently overwrites another coach's more recent change; a
   detected conflict produces a meaningful client-facing conflict state the coach can refresh and
   reconcile against.
6. **Implementation status:** not started; depends on Slice G8 (DR-1) landing first so the
   revision field lands on the correct model.
7. **Remaining engineering prerequisites:** the revision/version column itself; the comparison
   logic at the mutation boundary; a genuine concurrent-edit integration test (two simulated
   concurrent writers); client-facing conflict reporting and refresh/reconcile flow.
8. **Affected adoption units / Gate G slices:** `AU-A6b`, `AU-A9`; Slice G9.

## DR-4 — Structured squad/lineup proposal contract ownership

1. **Subject:** who owns the schema/contract for a structured (not free-text) AI-produced proposal
   that names concrete squad/lineup changes.
2. **Status:** `DECIDED`.
3. **Approved disposition:** the planning domain owns the validated proposal contract. AI
   providers produce untrusted inputs to it; they do not own eligibility, positional suitability,
   selection rules, or mutation authority. A10 and E08 ship as one implementation, not two.
4. **Governing ADR:** ADR-0166.
5. **Existing behavior vs. target behavior:** today, no structured mutation payload exists
   anywhere in production (`advisorResponseSchema` has no such shape; `PlannedMatchAdvisorViewModel`
   only carries free-text `insights`). Target: deterministic, planning-domain validation owns
   acceptance/rejection of every proposal regardless of which AI adapter produced its input;
   existing canonical eligibility/suitability functions remain authoritative and are called
   directly; validation re-runs server-side immediately before mutation.
6. **Implementation status:** not started; depends on Slices G8 (DR-1) and G9 (DR-3) landing
   first.
7. **Remaining engineering prerequisites:** the exact persisted proposal schema (not prescribed by
   ADR-0166); the provider adapter; the real "Apply" action; reuse (not reinvention) of E08's
   validated pipeline shape — the L1–L6 validation ladder, the assignment-graph integrity stage,
   the disposition ladder (`UNVERIFIABLE → STALE → INVALID_ALTERNATIVE → INCOMPLETE_ALTERNATIVE →
   VALID_ALTERNATIVE`); a real (not reproduced) call to `assertEligibleEventMatchPlayer()` for
   Event.
8. **Affected adoption units / Gate G slices:** `AU-A9` (A10), `AU-E8` (E08) — one capability;
   Slice G10.

## DR-5 — Round Board exact-position precision scope

1. **Subject:** whether Round Board gets exact-position precision, and at what cost.
2. **Status:** `DECIDED`.
3. **Approved disposition:** Round Board owns squad allocation; Lineup owns exact tactical
   placement. No tactical position field is introduced into `Selection`. Round Board provides
   clear contextual navigation to the Lineup/Formation editor for exact verification, and any
   position-related information it does show must clearly distinguish a player-profile signal
   from an actual match-slot assignment.
4. **Governing ADR:** ADR-0167.
5. **Existing behavior vs. target behavior:** `Selection` has no position field at all
   (`prisma/schema.prisma`, confirmed); the required "Open Lineup →" navigation affordance is
   already shipped. Target behavior already matches the approved design.
6. **Implementation status:** effectively complete — no schema change, no new engineering; this
   reduces to confirming the existing navigation affordance meets the approved design.
7. **Remaining engineering prerequisites:** none beyond a conformance check.
8. **Affected adoption units / Gate G slices:** `AU-C3b`; Slice G12.
9. **Previously considered alternative:** giving `Selection` a position field at one of the two
   existing vocabularies (24-code `CANONICAL_TACTICAL_POSITIONS` or 14-/12-code `SOURCE_ROLES`/
   `ExactRole`) — rejected as either a forbidden new schema coupling or treating
   `Player.primaryPosition` free text as validated data.

## DR-6 — Event Match Details architecture

1. **Subject:** whether Event matches get a dedicated match-level route, and how it's built.
2. **Status:** `DECIDED`.
3. **Approved disposition:** Event matches receive a dedicated match-level experience with
   appropriate League parity, built on shared Match Details components, lifecycle services, and
   canonical match behavior — not an independent Event-specific reimplementation.
4. **Governing ADR:** ADR-0168.
5. **Existing behavior vs. target behavior:** today, League has a dedicated Match Details route;
   Event does not (issue #696, OPEN). ARR-0034 already unified the narrower *post-match report*
   UI across both. Target: Event gets navigation/identity, preparation and lineup, match
   execution, and completed-match presentation parity with League, reusing shared components;
   post-match reporting reuses ARR-0034's shell directly.
6. **Implementation status:** not started.
7. **Remaining engineering prerequisites:** the route itself; an explicit audit of which shared
   components mount with Event's data shape as-is versus which need an Event-aware adapter;
   Event's own squad-generation/eligibility authorities remain consulted, not reimplemented.
8. **Affected adoption units / Gate G slices:** `AU-B3b`, `AU-E2a` — one implementation; Slice G13.
9. **Previously considered alternative:** parity stopping at the already-shared post-match shell
   without a standalone route — rejected as leaving B06-EVENT's "before" states permanently
   unbuildable in production.

## DR-7 — Shared Test-slot ownership

1. **Subject:** how a baseline redeploy and a Visual Authority Test-slot request should be
   reconciled when they conflict.
2. **Status:** `DECIDED`.
3. **Approved disposition:** active, valid Test-slot ownership must not be silently preempted by
   either a routine baseline redeploy or a `/visual-review release`/failed-deploy path (Option A).
   Both must prove authorization via the shared `decideRestoreBaseline` contract before aliasing.
   Emergency restoration remains available only through a separately defined, explicit, auditable
   override — never the default path.
4. **Governing ADR:** ADR-0169.
5. **Existing behavior vs. target behavior:** today, `deploy-test-baseline.sh` and
   `visual-review-deploy.yml`'s restore call sites alias the shared slot unconditionally, with no
   ownership check (ARR-0057's original finding; issues #871–#874). Target: both call sites reuse
   the existing `decideRestoreBaseline` contract rather than new, separate rules.
6. **Implementation status:** not started.
7. **Remaining engineering prerequisites:** updating `deploy-test-baseline.sh` and
   `visual-review-deploy.yml`; a regression test proving each refuses to overwrite a verified,
   currently-owned acceptance deployment while the defined emergency-override path remains
   available and auditable; closing issues #871–#874.
8. **Affected adoption units / Gate G slices:** none directly (operational prerequisite for the
   shared Test slot several slices use; not itself a product adoption unit). ARR-0057 updated to
   `Dispositioned`.
9. **Previously considered alternative (Option B):** extending the existing override-on-migration
   policy (already explicit for the Visual Authority lease) to acceptance ownership too, with
   explicit `ACCEPTED_SUPERSEDED`-style reporting on preemption — not selected; Option A was
   approved instead.

## DR-8 — Cross-PR approval-provenance remediation for `visual-authority:status`

1. **Subject:** how the retrospective approval reporter should resolve provenance across multiple
   PRs touching the same scenario.
2. **Status:** `ENGINEERING_REMEDIATION` — deliberately **not** an ADR. This is a tooling defect
   fix, not a product-policy decision; recording it as an ADR would misrepresent routine
   engineering work as something the product owner needed to approve architecturally.
3. **Approved disposition:** not applicable — no product-policy decision was requested or made
   here. The specification below describes the required engineering fix.
4. **Governing contract:** this register entry is the specification; no ADR, per the product
   owner's explicit instruction.
5. **Existing behavior vs. target behavior:** `status-report.mjs`/`run-gate.mjs` resolve each
   scenario's approval by reading `candidate.sourcePr` and checking only that one PR's comment
   thread, computing the visual-content fingerprint from the scenario's own `componentOwners` file
   content (confirmed by direct code read: neither call site hashes manifest JSON content
   directly; `fingerprint.mjs`'s broader `isFingerprintRelevant()`/`stripApprovalMetadata()`
   scaffolding is currently unused dead code or an unfinished feature — either way, not something a
   naive fix can safely assume is inert). A bare `sourcePr` backfill on the 53 affected manifests
   does not by itself fix this, because a real approval posted on a *later* PR touching the same
   `componentOwners` remains invisible regardless of whether `sourcePr` is populated. Target: the
   resolver evaluates the full GitHub PR-comment ledger across every PR whose diff intersects a
   scenario's `componentOwners`, not just one "introducing" PR.
6. **Implementation status:** specified, not implemented. No approval resolver or manifest code
   was changed by this PR.
7. **Remaining engineering prerequisites (the 8-point specification):**
   1. Authoritative approval source: the full cross-PR comment ledger, not one PR's thread.
   2. Historical revision verification: verify any candidate approval record against the
      scenario's own fingerprint at that revision vs. the current revision — never trust a bare
      pointer.
   3. Cross-PR decision ordering: when multiple PRs' threads could apply, take the chronologically
      most recent applicable command.
   4. Rejection precedence: a `/visual-reject` overrides an earlier `/visual-approve` for the same
      scenario when more recent, across the full ledger.
   5. Scenario-specific scope: apply the existing scoped/unscoped resolution rule per PR, using
      that PR's own diff — never treat one PR's unscoped approval as blanket coverage.
   6. Fingerprint preservation: confirm (test, don't assume) that any implementation change does
      not alter any scenario's computed fingerprint as a side effect.
   7. Missing or incomplete evidence: a scenario with no resolvable approval across the full ledger
      continues to report `UNVERIFIABLE` — never guess.
   8. Regression cases: re-approval on a later PR overrides a stale earlier one; a later rejection
      overrides an earlier approval; a backfilled/inferred `sourcePr` never retroactively marks a
      scenario `APPROVED` absent a real, fingerprint-verified approval.
8. **Affected adoption units / Gate G slices:** none directly — the live, PR-scoped gate is
   unaffected by this gap (it only evaluates its own PR's diff and comment thread). Affects
   *retrospective traceability* only: every `OWNER_APPROVED*` entry in `DESIGN_AUTHORITY_REGISTER.md`
   remains explicitly provisional until this ships.
9. **Recommendation:** file as a GitHub issue per `docs/agents/issue-and-arr-workflow.md` (a plain
   defect, not architectural residue) rather than implemented inline in a docs-only PR.

## DR-9 — Conflicting-evidence-source presentation

1. **Subject:** how production should present two evidence sources that disagree about the same
   fact.
2. **Status:** `DECIDED`.
3. **Approved disposition:** where canonical precedence already exists, apply it. Where two
   independent sources disagree and no canonical precedence exists, display the contradiction with
   source provenance and an explicit unresolved status — never fabricate a consensus value, and
   never silently prefer the most recent or most favorable source absent an established domain
   rule.
4. **Governing ADR:** ADR-0170.
5. **Existing behavior vs. target behavior:** `AU-A3`'s A04-S4 scenario demonstrates the conflict
   case with no production precedent for how to present it. Target: a required vocabulary —
   authoritative fact / supporting evidence / contradicting evidence / unresolved source conflict
   — used consistently wherever evidence is presented.
6. **Implementation status:** not started.
7. **Remaining engineering prerequisites:** the unresolved-conflict presentation itself (not yet
   built) for A04-S4; applying the same vocabulary wherever ADR-0171/ADR-0172 (opponent evidence)
   also need it.
8. **Affected adoption units / Gate G slices:** `AU-A3` (A04-S4 only); Slice G12.

## DR-10 — Opponent tactical-evidence interpretation

1. **Subject:** how to reconcile the two independent systems presenting opponent tactical
   tendency evidence.
2. **Status:** `DECIDED`.
3. **Approved disposition:** one canonical opponent-evidence interpretation, with multiple
   contextual presentations — Opponent Detail may show the comprehensive view, Match Preparation
   the concise, decision-relevant summary. These are different presentations of the same evidence,
   not competing interpretations with separate authority.
4. **Governing ADR:** ADR-0171.
5. **Existing behavior vs. target behavior:** today, `opponent-context.ts`'s pattern system and
   `playing-style-query.ts`'s tendency system are two unreconciled computations over related
   source data (ARR-0055's original finding). Target: both surfaces derive from one shared
   interpretation; ADR-0171 does not mandate which existing computation survives.
6. **Implementation status:** not started.
7. **Remaining engineering prerequisites:** verifying correctness of the surviving computation
   against real data before picking it; reconciling `OpponentTacticalTendencySection` and the
   compact-memory "Recurring tactical evidence" presentation onto it.
8. **Affected adoption units / Gate G slices:** `AU-E4`; Slice G11. ARR-0055 updated to
   `Dispositioned`.

## DR-11 — Opponent score authority

1. **Subject:** which of two independent sources is authoritative for a completed opponent
   encounter's score.
2. **Status:** `DECIDED`.
3. **Approved disposition:** canonical Matchboard match results take precedence for matches
   Matchboard itself recorded. `OpponentSportingEvidence` is a fallback for matches Matchboard did
   not record, never a co-equal source. Never synthesize a 0-0 draw from missing values; never
   treat an unknown result as a completed draw; exclude future/cancelled fixtures from completed-
   result claims.
4. **Governing ADR:** ADR-0172.
5. **Existing behavior vs. target behavior:** today, `buildOpponentContext()`'s `?? 0` fallback can
   fabricate a 0-0 draw and admits future/cancelled fixtures (issue #859, OPEN; ARR-0056's
   original finding). Target: a defined source precedence (canonical result first,
   `OpponentSportingEvidence` fallback second, explicit "no result known" otherwise), with missing
   data always rendered as missing, never defaulted.
6. **Implementation status:** not started.
7. **Remaining engineering prerequisites:** updating `buildOpponentContext()`/`getOpponentHistory()`
   to implement the precedence rule; a regression test for issue #859 proving no fabricated score
   and no future/cancelled fixture appearing as a completed result.
8. **Affected adoption units / Gate G slices:** `AU-E4`; Slice G11. ARR-0056 updated to
   `Dispositioned`.

## DR-12 — Audit before migrating existing 24-code position data

1. **Subject:** whether existing stored 24-code tactical-position data needs a migration before
   `AU-A5`'s player-editor-form switches to the approved 14-role picker.
2. **Status:** `AUDIT_REQUIRED` — deliberately **not** an ADR, and this entry does **not**
   authorize a migration. ADR-0154 already defines the 24→14/12-role compatibility projection
   going forward; what remains is confirming it actually covers every value stored today.
3. **Approved disposition:** not applicable — this is an audit prerequisite, not a product-policy
   decision.
4. **Governing contract:** ADR-0154 (existing, unchanged) defines the compatibility projection
   this audit checks against; no new ADR records the audit requirement itself.
5. **Existing behavior vs. target behavior:** `AU-A5`'s player editor still exposes the full
   24-code vocabulary; the approved design needs the 14-role picker. Whether existing data blocks
   that switch is unknown until the audit runs.
6. **Implementation status:** audit not yet run.
7. **Remaining engineering prerequisites:** run the existing compatibility projection read-only
   against production data to identify unsupported or ambiguous values; only if that audit finds a
   real gap does a migration need scoping (and that migration, if needed, is itself separate Gate G
   engineering, not authorized by this entry).
8. **Affected adoption units / Gate G slices:** `AU-A5`; not yet sequenced into a numbered Gate G
   slice (blocked on the audit's own result, not on a slice dependency).

## Already decided (prior to this remediation, cited for traceability)

| Decision | Record | Status | Note |
|---|---|---|---|
| Player position evolves automatically via evidence, no coach-approval gate | ADR-0139 | Accepted | Directionally superseded for *primary-position changes specifically* by ADR-0160 (see `AU-A10`/`AU-D3`) — not yet implemented. |
| Canonical 24-code tactical-position vocabulary | ADR-0154 | Accepted | Partially supersedes ADR-0129; both still cited depending on context (exact-slot identity vs. automatic-planning eligibility). |
| Coach-approved primary-position changes + materiality-gated attribute mutations | ADR-0160 | Accepted (2026-11-23) | Decided; not implemented. Explicitly leaves the `PlayerProfileSuggestion`/ARR-0049 schema-revival question open. |
| Match Insights consolidation | ADR-0149 | Accepted, fully implemented | — |
| Coach learning loop (all 7 slices incl. opponent memory, 5-week cycle, backfill) | ADR-0152 | Accepted, **fully delivered** 2026-09-27/28 | Corrects this programme's earlier memory that slices 5–7 were still pending — they are not. |
| Development context & evidence layer | ADR-0155 | Accepted, Steps B0–B8 delivered | — |
| Contextual coach workspace convergence | ADR-0157 | Accepted, delivered incrementally | Today's Assistant Coach fallback (`AU-C4`) is explicitly named as the next extension point (§4/§6). |
| Visual Authority Gate — comment ledger is sole approval record | ADR-0159 | Accepted, Stage A+B active | Governs the entire Design Authority Register. |
| On-demand UI Lab capture + evidence archival | ADR-0161 | Accepted, capture pipeline half-implemented | Workflow consolidation explicitly deferred (plan only). |
| League/Event post-match UI unification | ARR-0034 | **Resolved** 2026-08-28 | Corrects this programme's earlier memory treating it as open residue. |

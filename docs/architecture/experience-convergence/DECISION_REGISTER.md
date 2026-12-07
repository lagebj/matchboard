# Decision Register

Architectural and policy decisions that block one or more adoption units in
`PRODUCTION_CONTRACTS.md`. Each entry states the exact decision required, the consequence of each
viable option, a recommendation where evidence supports one, and which contracts it blocks. Items
already decided (even if not yet implemented) are listed in "Already decided" for traceability,
not because they're open — see each adoption unit's own classification for implementation status.

## Open decisions

### DR-1 — Selection vs. MatchLineup: which model owns "who's playing"?

- **Record:** ARR-0051, state `Identified`, no disposition yet.
- **Decision required:** `Selection` (Round Board's planning model) and `MatchLineup`/
  `MatchLineupAssignment` (the Tactics/lineup editor's model) are two unsynced representations of
  the same real-world fact. Pick one: (a) make one canonical and the other a derived/read view,
  (b) keep both but define and enforce a reconciliation contract between them, or (c) merge into
  one model with a migration.
- **Consequence per option:** (a) is the cleanest long-term but is a real data migration touching
  every lineup/selection read and write path; (b) is incremental but risks the exact
  AI-Advisor-blind-to-lineup-edits bug already confirmed in production continuing to recur in new
  surfaces; (c) is the most disruptive, lowest-risk-of-recurrence option.
- **Recommendation:** none — this is a genuine product/architecture call the owner needs to make
  with full view of both models' callers; Gate F does not have standing to pick for them.
- **Blocks:** `AU-A6a`, `AU-A6b`, `AU-A9`, `AU-B5`, and (pending Gate E integration) any Gate E
  structured-proposal-application contract that mutates lineup/selection state.

### DR-2 — Canonical realized-position evidence

- **Record:** ARR-0052, state `Identified`, no disposition yet.
- **Decision required:** realised match positions currently have two persisted representations.
  Pick the one authoritative source for "what position did this player actually play."
- **Consequence per option:** leaving both active risks silent divergence wherever a new surface
  picks the wrong one; consolidating requires auditing every existing reader first.
- **Recommendation:** none — no adoption unit audited in this pass reads the non-canonical side
  directly (D01/D02/D04/D09 all confirmed on the canonical side via `position-usage-history.ts`),
  so this is not yet load-bearing for Gates A–D. It becomes load-bearing the moment a Gate G slice
  needs one authoritative realized-position record for exact-slot validation — flag explicitly in
  that slice's own contract rather than resolving here.
- **Blocks:** nothing in Gates A–D confirmed so far; likely relevant to Gate E's E08-adjacent
  exact-slot contracts (pending Gate E integration).

### DR-3 — Lineup/selection concurrency protection

- **Record:** no dedicated ADR or ARR owns this directly. Adjacent records: ARR-0053 (`Confirmed`
  — planned rotation time representation diverges from the live period model) and ARR-0046
  (`Dispositioned` — League/Event live-coordination asymmetry, decided but not fully executed).
  Neither constitutes a concurrency-protection decision for applying a lineup/selection mutation.
- **Decision required:** should `MatchLineupAssignment` (and/or `Selection`) gain a revision/
  version/fingerprint field for optimistic-concurrency conflict detection? `prisma/schema.prisma`
  confirms neither has one today.
- **Consequence per option:** without it, every "apply this change" UI (A07's conflict state, A09,
  A10, and any Gate E structured-proposal application) can only ever *illustrate* a conflict state,
  never detect a real one — concurrent coach edits silently last-write-wins.
- **Recommendation:** add a revision/version column to whichever model DR-1 settles on as
  canonical, once DR-1 is resolved — doing this before DR-1 risks building the field on the wrong
  model.
- **Blocks:** `AU-A6b`, `AU-A9`, `AU-A9`'s Gate E analogue (structured-proposal application),
  downstream of `DR-1`.

### DR-4 — Structured-proposal schema ownership

- **Record:** none. No ADR or ARR owns this. Gate E W7's own manifest explicitly discloses its
  proposal representation is `SIMULATED_ONLY`, "not the real production `advisorResponseSchema`
  contract."
- **Decision required:** who owns the schema for a structured (not free-text) Assistant
  Coach/Advisor output that proposes concrete squad/lineup changes — is it an extension of the
  existing Advisor response contract (ADR-0152/ADR-0155's domain), a new AI-output schema, or does
  it belong with the Selection/MatchLineup model DR-1 settles on?
- **Consequence per option:** treating it as an Advisor-contract extension keeps one AI-output
  surface but couples Advisor versioning to lineup-mutation semantics; a separate schema avoids
  that coupling but duplicates validation logic Advisor already has reason to share.
- **Recommendation:** decide after `DR-1`, since a structured proposal's "target" is whatever model
  DR-1 names canonical — resolving schema ownership first risks binding it to the wrong model.
- **Blocks:** `AU-A9` (A10), and Gate E's E08 adoption unit (pending Gate E integration) — tracked
  as one decision for both, not two, per the Gate A reconciliation pass's explicit finding that A10
  is E08's direct ancestor.

### DR-5 — Round Board exact-position precision scope

- **Record:** `docs/ui-lab/gate-c-w2-candidates/POSITION_VOCABULARY_AND_PRECISION.md` (design-wave
  documentation, not a governing ADR).
- **Decision required:** Matchboard has two real, distinct position vocabularies — the 24-code
  `CANONICAL_TACTICAL_POSITIONS` (ADR-0154, exact formation-slot identity) vs. the 14-/12-code
  `SOURCE_ROLES`/`ExactRole` (ADR-0129, automatic-planning eligibility) — and `Selection` (Round
  Board's own model) has no position field at all (`prisma/schema.prisma`, independently
  confirmed). Does Round Board get exact-position precision at all, and if so, at which
  vocabulary's cost?
  - **Option A** (the wave's own recommendation): narrow Round Board's contract to
    assignment-only + a real "Open Lineup →" navigation affordance (already shipped); exact
    verification belongs to the Lineup/Formation editor.
  - **Option B**: give `Selection` a position field at one of the two vocabularies, accepting
    either a forbidden new schema coupling or treating `Player.primaryPosition` free text as
    validated data.
- **Recommendation:** Option A — it requires no schema change, no new vocabulary coupling, and the
  navigation affordance is already shipped and real.
- **Blocks:** `AU-C3b`.

### DR-6 — Does Event get a standalone Match Details route?

- **Record:** issue #696 (OPEN, "Match Insights domain layer has no Event equivalent").
- **Decision required:** League already has a dedicated Match Details route; Event does not.
  ARR-0034 already unified the *post-match report* UI across League/Event, but that's narrower
  than a full Match Details route (before/live/after). Does Event get its own route, or does
  parity stop at the shared post-match shell?
- **Consequence per option:** a standalone route gives full design parity but duplicates
  before/live state handling Event doesn't currently need elsewhere; stopping at the shared shell
  is cheaper but leaves `AU-B3b`/B06-EVENT's "before" states permanently unbuildable in production.
- **Recommendation:** none — this is a product-scope call (how much does Event need to look like
  League) rather than a technical one.
- **Blocks:** `AU-B3b`.

### DR-7 — Cross-workflow Test-slot ownership (ADR-0159/ADR-0161 follow-up)

- **Record:** ARR-0057 (`Open`), tracked via issue #871 (OPEN, "baseline-redeploy/Visual Authority
  preemption policy decision needed"), plus three unfixed residue issues from the same pipeline
  (#872, #873, #874 — `incomplete/transitioning previous owner overwritable`,
  `newer failed attempt can overwrite earlier valid status comment`, `stale Accepted-on-Test
  comment after later partial failure`).
- **Decision required:** when a baseline-redeploy and a Visual Authority Test-slot request
  conflict, which one wins, and how should status comments be reconciled across concurrent
  attempts?
- **Recommendation:** none — explicitly named by ARR-0057 itself as "tracked for project-owner
  decision," not something Gate F should pre-empt.
- **Blocks:** nothing in `PRODUCTION_CONTRACTS.md` directly; relevant to any Gate G slice's
  verification plan that needs the shared Test slot, and to `DR-8` below.

### DR-9 — Conflicting-evidence-source priority rule

- **Record:** none — a genuinely new question, not yet raised anywhere else in the programme.
- **Decision required:** `AU-A3`'s A04-S4 scenario demonstrates two evidence sources disagreeing
  about the same fact. No ADR or ARR defines which source wins (or how the disagreement should be
  presented) when this happens for real.
- **Recommendation:** none — needs the product owner's judgment on what a coach should see when
  sources disagree (show both with provenance, pick a priority order, or something else).
- **Blocks:** `AU-A3` (A04-S4 only; A04-S1/S2/S3/S5/S6 are unaffected).

### DR-10 — Opponent tactical-tendency presentation reconciliation

- **Record:** ARR-0055, state `Identified` (2026-12-01), no disposition yet.
- **Decision required:** Opponent Detail's real production page renders a tactical-tendency system
  (`OpponentTacticalTendencySection`) that is unreconciled with the "Recurring tactical evidence"
  presentation `AU-E4`'s compact memory widget reuses — two systems presenting related evidence
  differently in the same product.
- **Recommendation:** none — needs an owner choice of which becomes canonical, or how the two are
  differentiated by purpose rather than merged.
- **Blocks:** `AU-E4`.

### DR-11 — Opponent score source reconciliation

- **Record:** ARR-0056, state `Identified` (2026-12-01), no disposition yet.
- **Decision required:** `OpponentSportingEvidence` and `PostMatchReport` are two independent,
  unreconciled sources for the same opponent score fact. `AU-E4`'s fixture keeps them consistent
  only by construction; production does not guarantee it, and issue #859 (fabricated 0-0 draws) is
  a direct symptom of this unreconciled pair.
- **Recommendation:** none — needs an owner choice of which source is canonical for which
  situation (e.g., `PostMatchReport` once it exists, `OpponentSportingEvidence` as a fallback only
  when explicitly marked complete — but this is exactly the kind of priority call DR-9 and DR-10
  also need, and may be worth deciding as one evidence-precedence policy rather than three).
- **Blocks:** `AU-E4`, and issue #859's real fix.

### DR-12 — Migration plan for existing 24-code stored position data

- **Record:** none — ADR-0154 defines the 24→14/12-role compatibility projection going forward,
  but does not itself audit every currently-stored `Player.primaryPosition`/secondary/tertiary
  value against it.
- **Decision required:** before `AU-A5`'s player-editor-form switch to the 14-role picker, confirm
  the existing compatibility projection actually covers every value stored today, or define a
  one-time backfill for the ones it doesn't.
- **Recommendation:** run the compatibility projection read-only against production data first
  (an audit, not a migration) to find out whether this is even a real gap before scoping any
  migration work.
- **Blocks:** `AU-A5`.

### DR-8 — Backfill `sourcePr` on Gate C W2–W3 / D / E manifests

- **Record:** none — a tooling gap found during this Gate F pass, documented in
  `DESIGN_AUTHORITY_REGISTER.md`'s "Tooling gap" section.
- **Decision required:** none, really — this is a mechanical fix, not a policy question. Listed
  here only so it isn't lost: backfill the `sourcePr` field (or an equivalent provenance pointer)
  on the 53 manifests this register had to reconstruct by hand, so
  `npm run visual-authority:status` stops reporting `UNVERIFIABLE` for them.
- **Recommendation:** file as a GitHub issue per `docs/agents/issue-and-arr-workflow.md` (a plain
  defect, not architectural residue) rather than fixed inline in this Gate F PR, since Gate F does
  not change production/tooling code.
- **Blocks:** nothing functionally (the live gate is unaffected) — it blocks future *retrospective
  traceability*, which is exactly what this register needed to reconstruct by hand.

## Already decided (cited for traceability, not open)

| Decision | Record | Status | Note |
|---|---|---|---|
| Player position evolves automatically via evidence, no coach-approval gate | ADR-0139 | Accepted | Directionally superseded for *primary-position changes specifically* by ADR-0160 (see `AU-A10`/`AU-D3`) — not yet implemented. |
| Canonical 24-code tactical-position vocabulary | ADR-0154 | Accepted | Partially supersedes ADR-0129; both still cited depending on context (exact-slot identity vs. automatic-planning eligibility). |
| Coach-approved primary-position changes + materiality-gated attribute mutations | ADR-0160 | Accepted (2026-11-23) | Decided; not implemented. Explicitly leaves the `PlayerProfileSuggestion`/ARR-0049 schema-revival question open. |
| Match Insights consolidation | ADR-0149 | Accepted, fully implemented | — |
| Coach learning loop (all 7 slices incl. opponent memory, 5-week cycle, backfill) | ADR-0152 | Accepted, **fully delivered** 2026-09-27/28 | Corrects this programme's earlier memory that slices 5–7 were still pending — they are not. |
| Development context & evidence layer | ADR-0155 | Accepted, Steps B0–B8 delivered | — |
| Contextual coach workspace convergence | ADR-0157 | Accepted, delivered incrementally | Today's Assistant Coach fallback (`AU-C4`) is explicitly named as the next extension point (§4/§6). |
| Visual Authority Gate — comment ledger is sole approval record | ADR-0159 | Accepted, Stage A+B active | Governs this entire register. |
| On-demand UI Lab capture + evidence archival | ADR-0161 | Accepted, capture pipeline half-implemented | Workflow consolidation explicitly deferred (plan only). |
| League/Event post-match UI unification | ARR-0034 | **Resolved** 2026-08-28 | Corrects this programme's earlier memory treating it as open residue. |

# Gate E — Wave 5 Source Reconciliation (E05)

Status: initiation documentation for Gate E Wave 5, produced before any Wave 5 implementation,
per the programme's required order (recover sources → audit current state → scope → implement).

## 1. Source bundle location and provenance

The handoff bundle is recovered on disk at:

```
.matchboard-work/Matchboard_Experience_Coding_Agent_Handoff_v0.5.5_2026-10-09/
```

Gitignored, exactly as documented in every prior Gate E wave's own `SOURCE_RECONCILIATION.md` —
this wave reuses that same precedent rather than re-deriving it. The bundle root
(`00_READ_ME_FIRST.md` … `09_SOURCE_REFERENCE_INDEX.md`) and `programme_v054/`
(`00_START_HERE.md` … `26_CANDIDATE_MANIFEST_TEMPLATE.json`) remain two independently-numbered
directories; `02_AUTHORITY_SCOPE_AND_APPROVALS.md` lives at the bundle root, not at
`programme_v054/02_...` (which is `02_GATE_A_FOUNDATION_DESIGN_SPEC.md` — the same
wrong-directory ambiguity W1–W4 already documented).

All documents named in this wave's mission brief §2 were located and read in full:
`00_READ_ME_FIRST.md` and `02_AUTHORITY_SCOPE_AND_APPROVALS.md` (bundle root);
`01_APPROVED_PRODUCT_EXPERIENCE_CONTRACT.md`, `03_WORKSPACE_OWNERSHIP_AND_MATCH_LIFECYCLE.md`,
`13_DISTINCTIVE_EXPERIENCE_REQUIREMENTS.md`, `14_EXPERIENCE_REQUIREMENT_TRACEABILITY.csv`,
`17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md`, `21_FIXTURE_CAPTURE_AND_AUTHORITY.md`,
`23_CANDIDATE_REVIEW_AND_APPROVAL_FORM.md`, `24_CONFLICT_AND_BLOCKER_REGISTER.md`,
`25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv`, `26_CANDIDATE_MANIFEST_TEMPLATE.json` (`programme_v054/`).
No source-recovery gap exists for Wave 5.

## 2. Authority scope (bundle root `02_AUTHORITY_SCOPE_AND_APPROVALS.md`)

Unchanged from every prior Gate E wave: only a **UI Lab-only design PR** is authorised —
`src/app/dev/ui-lab/**` route/fixture/local presentation code, nonproduction tests, a narrowly
targeted `scripts/ui-lab-visual-review.mjs` scenario registration, and candidate-provenance
documentation. No production route, no production `src/components/**` change, no `src/domain/**`
change, no engine/mutation-path change, no auth/permissions change, no Prisma schema/migration,
no real player data, no provider connection, no app-shell/global-CSS change, no deployment
workflow change. `DESIGN_DIRECTION_ACCEPTED` ≠ `CANDIDATE_GOLDEN` ≠ `APPROVED_GOLDEN` ≠
`VERIFIED_PRODUCTION`.

## 3. Gate E register — the exact E05 row

From `programme_v054/25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv` line 29 (verbatim, re-confirmed against
the live file):

| Field | Value |
|---|---|
| `golden_id` | E05 |
| `gate` | E |
| `family` | Team Detail |
| `design_surface` | Tab-specific task |
| `required_state` | Focus/movement/history |
| `required_viewports_or_themes` | Desktop dark + mobile light |
| `primary_acceptance_question` | Less repeated header/cards, preserve admin features |
| `existing_owner_or_reference` | league team pages |
| `status` | Needs golden |
| `capture_wave` | GATE_E |
| `direction_status` | DIRECTIONAL_ONLY |
| `official_golden_status` | NOT_READY |
| `source_commit` | b070df73664d816f1b0ebc61d54487a24044972e |

No XR-code is attached to E05 in the register (same pattern as E04's row — not every row carries
a specific XR id). This wave therefore grounds its acceptance criteria in the row's own acceptance
question, the general composition principles of `13_DISTINCTIVE_EXPERIENCE_REQUIREMENTS.md`
(XR-S02 "object-first composition without dashboard homogenization" and XR-A04 "editorial
selection and progressive disclosure" are the two normative principles that actually describe
E05's "less repeated header/cards" ask — neither is row-scoped to E05 specifically, both apply
generally per `13_...md`'s "Workstream integration" §"Gate E: verify XR-T01, XR-A01/A02/A04 in
League/Events/Season... then full comparative coverage"), and `17_CONTEXT_LOCAL_INTERACTION_
CONTRACT.md` (XR-I01/XR-I02) for the tab-switch/navigation decisions.

`14_EXPERIENCE_REQUIREMENT_TRACEABILITY.csv` and `24_CONFLICT_AND_BLOCKER_REGISTER.md` have no
Team Detail/Focus/Movement/History-specific rows — confirmed by direct grep, not assumed absent.

Only E05 is authorised for Wave 5. E06/E08 remain deferred (per `WAVE_SCOPE.md`). E01–E04 are
prior waves' completed, merged work (PRs #848/#850/#855/#857/#858) and are not touched here.

## 4. `26_CANDIDATE_MANIFEST_TEMPLATE.json` remains superseded

Same finding as every prior Gate E wave: the v0.5.4 template's flat shape is not used. This wave's
`candidate_manifest.json` follows the live schema actually enforced by the Visual Authority Gate,
modelled structurally on the most recent merged Gate E manifest (W4/E04, PR #858).

## 5. The ADR-0156 Season Patterns placement conflict — the real tension this wave must resolve

ADR-0156 §7 (`docs/adr/0156-team-season-profile.md`) states explicitly, as a **Delivered,
Accepted** decision (not a draft):

> "Team Detail gains an explicit, URL-backed selected League Season (`?periodId=`), a compact
> `Season patterns` summary (max 3) **between the header and the tab rail**, and a first-class
> `Patterns` tab..."

`TeamSeasonPatternSummary` (`src/components/team/team-season-pattern-summary.tsx:6-10`) carries
the identical constraint in its own doc comment: "Compact 'Season patterns' surface shown between
the Team Detail header and the tab rail (ADR-0156 §07 §3)." This is a real, already-shipped,
already-approved production placement — not a directional proposal.

E05's acceptance question ("less repeated header/cards") is in direct tension with "always render
a 3-card pattern summary between the header and every tab," because the Season Patterns summary
is itself repeated identity-adjacent content shown identically regardless of which task
(Focus/Movement/History) the coach actually selected.

**Resolution adopted for this wave** (per mission brief §11 "Season Patterns" — "If the candidate
demonstrates reduced global repetition by presenting Season Patterns differently, mark that layout
as directional and document the existing accepted contract it would supersede or refine"):

- The candidate's shared shell keeps a Season Patterns affordance reachable from every tab (so the
  canonical ADR-0156 semantics — same ranked `PatternViewModel[]`, same "max 3," same "renders
  nothing when empty," same `viewPatternsHref` to the real Patterns tab — are never recomputed or
  reinterpreted), but **repositions it as a single collapsed summary row directly under the
  identity strip, not repeated as a full 3-card grid above every one of the three task views.**
  This is marked `DIRECTIONAL_ONLY` in `candidate_manifest.json` and documented here as explicitly
  **superseding, for this candidate only**, ADR-0156 §7's literal "between header and tab rail on
  every load" placement — it does not change `TeamSeasonPatternSummary`, `presentPattern()`, or
  `selectTopPatternKeys()` themselves, all of which are reused byte-for-byte.
- No new AI call, no new pattern computation, no re-ranking — `VISUAL_VS_CURRENT.md` records the
  exact before/after placement so a reviewer can see this is a layout change, not a semantic one.
- If this directional layout is ever adopted in production, it requires its own ADR amendment to
  ADR-0156 §7 (not implied here) — this wave does not attempt that amendment; it only demonstrates
  and discloses the alternative.

## 6. Other load-bearing constraints carried into Wave 5

- **XR-I01/XR-I02** (`17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md`): tab switching between
  Focus/Movement/History is a `SAME_VIEW`/local-state decision inside one Team Detail workspace —
  exactly the existing production `TabRail` pattern (`team-detail.tsx:1211-1216`), never a route
  change per tab. The candidate's local URL-backed task selector (if used) is `SAME_OBJECT_TAB`,
  mirroring production's existing `?tab=patterns` deep-link precedent
  (`team-detail.tsx:1108,489`), not a new interaction class.
- **ADR-0136** (Touchline Design Atlas): the existing Touchline tokens/primitives
  (`TeamShield`, `TouchlinePageHeader`, `TabRail`, `Surface`, `SectionHeader`, `MetricTile`,
  `StatusPill`, `MovementArrow`) are reused unmodified; no new visual primitive is introduced
  without a governing design decision (brief §16).
- **ADR-0157** (Contextual Coach Workspace Convergence): governs Match Preparation's own
  identity→evidence→plan hierarchy pattern reused conceptually (object identity stable, task
  content varies) but ADR-0157 itself does not govern Team Detail directly — cited for the general
  "stable identity, variable task" composition precedent only, not as a binding Team Detail
  contract.
- **ADR-0159/ADR-0161**: govern the Visual Authority Gate and on-demand capture workflow this PR's
  review process follows (`docs/development/coding-agent-working-session.md`, already read in
  full per the required-read-order).
- **No existing ARR** references Team Detail, Focus, Movement, or History (`docs/arr/` grep:
  0028 and 0041 are unrelated — plan/run/learn lifecycle duplication and round-scoped-availability
  writer gap respectively, neither touches Team Detail). This wave's own new finding (§7 below) is
  therefore new, not a re-statement of existing residue.

## 7. New finding carried forward (not fixed in this wave): `finalizedRounds` is not League-Season-scoped

Verified directly in `src/app/(app)/o/[orgSlug]/teams/[teamId]/page.tsx:255-269` — the
`db.matchRound.findMany({ where: { status: "FINALIZED", matches: { some: { teamId: team.id } },
...orgWhere }, orderBy: { createdAt: "desc" }, take: 20 })` query that produces `finalizedRounds`
has **no `leagueSeasonId` filter of any kind**. It returns the 20 most recent finalized rounds for
the team across every League Season that has ever existed for the organisation, while the same
page already has a real, explicit, URL-backed `selectedLeagueSeasonId` (used for `record`, the
Team Season Profile, and the Patterns tab, per ADR-0156 §07 §2). The production `HistoryTab`
(`team-detail.tsx:722-757`) and its own doc/UI make no claim about season scope either way — this
is a genuine, previously-undocumented gap, not a conflict between two competing sources.

Per the mission brief §10 "Important scope rule," this wave's History candidate (`GATE-E-W5-E05-
HISTORY`) must not label its fixture rounds as "this season's history" without a verified filter —
the fixture therefore declares its own explicit, honest scope statement rather than claiming
production parity it does not have (`DATA_TRUTH_AND_FIXTURES.md`). Per `docs/agents/issue-and-
arr-workflow.md`'s three-way test (plain missing-filter defect, not two competing sources of
truth, not fixed in this UI-Lab-only PR) this is filed as a GitHub issue, not an ARR — see
`BLOCKERS.md`.

## 8. Source-recovery outcome

No source-recovery failure occurred. All required documents were found. The one substantive
finding is the ADR-0156 placement tension (§5), which this wave resolves by explicit, documented,
`DIRECTIONAL_ONLY` disclosure rather than a silent production-contradicting claim, and the
`finalizedRounds` season-scoping gap (§7), which this wave discloses and defers to a filed issue.

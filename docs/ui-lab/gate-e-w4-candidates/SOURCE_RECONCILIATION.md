# Gate E — Wave 4 Source Reconciliation (E04)

Status: initiation documentation for Gate E Wave 4, produced before any Wave 4 implementation,
per the programme's required order (recover sources → audit current state → scope → implement).

## 1. Source bundle location and provenance

The handoff bundle is recovered on disk at:

```
.matchboard-work/Matchboard_Experience_Coding_Agent_Handoff_v0.5.5_2026-10-09/
```

Gitignored, exactly as documented in Gate E W1/W2/W3's own `SOURCE_RECONCILIATION.md` files — this
wave reuses that same precedent rather than re-deriving it. The bundle root (`00_READ_ME_FIRST.md`
… `09_SOURCE_REFERENCE_INDEX.md`) and `programme_v054/` (`00_START_HERE.md` …
`26_CANDIDATE_MANIFEST_TEMPLATE.json`) remain two independently-numbered directories.

All documents named in this wave's mission brief §2 were located and read in full:

| Document | Location | Status |
|---|---|---|
| `00_READ_ME_FIRST.md` | bundle root | FOUND |
| `02_AUTHORITY_SCOPE_AND_APPROVALS.md` | bundle root (not `programme_v054/02_...`, which is `02_GATE_A_FOUNDATION_DESIGN_SPEC.md` — same wrong-directory ambiguity W1 already documented) | FOUND |
| `01_APPROVED_PRODUCT_EXPERIENCE_CONTRACT.md` | `programme_v054/01_...md` | FOUND |
| `03_WORKSPACE_OWNERSHIP_AND_MATCH_LIFECYCLE.md` | `programme_v054/03_...md` | FOUND |
| `13_DISTINCTIVE_EXPERIENCE_REQUIREMENTS.md` | `programme_v054/13_...md` | FOUND |
| `14_EXPERIENCE_REQUIREMENT_TRACEABILITY.csv` | `programme_v054/14_...csv` | FOUND — no E04-specific row beyond the register itself (§3 below) |
| `17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md` | `programme_v054/17_...md` | FOUND |
| `21_FIXTURE_CAPTURE_AND_AUTHORITY.md` | `programme_v054/21_...md` | FOUND |
| `23_CANDIDATE_REVIEW_AND_APPROVAL_FORM.md` | `programme_v054/23_...md` | FOUND |
| `24_CONFLICT_AND_BLOCKER_REGISTER.md` | `programme_v054/24_...md` | FOUND |
| `25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv` | `programme_v054/25_...csv` | FOUND |
| `26_CANDIDATE_MANIFEST_TEMPLATE.json` | `programme_v054/26_...json` | FOUND — superseded, same as every prior wave (§4) |

No source-recovery gap exists for Wave 4; the mission brief's "if a source is unavailable" blocker
procedure does not apply.

## 2. Authority scope (bundle root `02_AUTHORITY_SCOPE_AND_APPROVALS.md`)

Unchanged from Wave 1–3: only a **UI Lab-only design PR** is authorised —
`src/app/dev/ui-lab/**` route/fixture/local presentation code, nonproduction tests, a narrowly
targeted `scripts/ui-lab-visual-review.mjs` scenario registration, and candidate-provenance
documentation. No production route, `src/components/**` (outside `dev/ui-lab`), `src/domain/**`,
engine, auth/permissions, Prisma schema/migration, real player/opponent data, provider connection,
app shell/global CSS, or deployment workflow change. `DESIGN_DIRECTION_ACCEPTED` ≠
`CANDIDATE_GOLDEN` ≠ `APPROVED_GOLDEN` ≠ `VERIFIED_PRODUCTION`.

## 3. Gate E register — the exact E04 row

From `programme_v054/25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv` (verbatim, re-confirmed against the
live file — not copied from W1's own already-recorded table):

| Field | Value |
|---|---|
| `golden_id` | E04 |
| `gate` | E |
| `family` | Opponent Detail |
| `design_surface` | Previous encounter context |
| `required_state` | History known/unknown |
| `required_viewports_or_themes` | Desktop dark + mobile light |
| `primary_acceptance_question` | Opponent memory actionable in Match Preparation |
| `existing_owner_or_reference` | opponent memory, ADR-0152 |
| `status` | Needs golden |
| `capture_wave` | GATE_E |
| `direction_status` | DIRECTIONAL_ONLY |
| `official_golden_status` | NOT_READY |

No XR-code is attached to E04 in the register (unlike several sibling rows) — this wave therefore
grounds its acceptance criteria in the row's own acceptance question plus the general
`17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md` (XR-I01/XR-I02) contract, not a row-specific XR
requirement that does not exist.

Only E04 is authorised for Wave 4. E05/E06/E08 remain deferred (per `WAVE_SCOPE.md`). E03 and E07
are Wave 3's completed, merged work (PR #857) and are not touched here.

## 4. `26_CANDIDATE_MANIFEST_TEMPLATE.json` remains superseded

Same finding as every prior Gate E wave: the v0.5.4 template's flat shape is not used. This wave's
`candidate_manifest.json` follows the live schema actually enforced by the Visual Authority Gate,
as used in every merged Gate A–D/E `candidate_manifest.json` (most recently PR #857's Wave 3
manifest, which this wave's manifest is structurally modelled on).

## 5. Other load-bearing constraints carried into Wave 4

- **XR-I01/XR-I02** (`17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md`) governs the one real interaction
  design decision this wave makes: connecting Match Preparation and Opponent Detail without
  inventing a new route or a new mutation pathway. The mission brief's own suggested routes (one
  per required state, not one per panel) confirm the `SAME_OBJECT_TAB` decision — a local
  `?panel=` query param — is the only approved shape; see `INTERACTION_AND_STATE_AUDIT.md`.
- **21_FIXTURE_CAPTURE_AND_AUTHORITY.md** governs fixture identity (`fixtureId`/`fixtureVersion`/
  `fixtureSha256`/`SYNTHETIC_LABELED`), the capture-manifest field list, and the evidence-level
  vocabulary (`CANDIDATE_GOLDEN` vs `APPROVED_GOLDEN` etc.) reused verbatim in
  `candidate_manifest.json` below.
- ADR-0149 (Match Insights) and ADR-0152 (Coach Learning Loop §6, Opponent Memory) are the two
  ADRs the register's own `existing_owner_or_reference` names; both are read in full and are the
  basis for `opponent-context.ts`/`opponent-memory-view-model.ts` reuse (`CURRENT_STATE_AUDIT.md`).
- ADR-0157 (Contextual Coach Workspace Convergence) §6 fixes Match Preparation's own hierarchy
  (identity → opponent memory → ranked insights → current plan → coaching intent) — preserved
  unchanged in `MatchPreparationView`.
- ADR-0159/ADR-0161 govern the Visual Authority Gate and on-demand capture workflow this PR's
  review process follows (`docs/development/coding-agent-working-session.md`, already read in
  full as the required-read-order's step 1).

## 6. Deviation from a strict "earliest unaccepted row" rule

Gate E's register still has E05 before E04 is accepted as `APPROVED_GOLDEN`/merged-and-approved —
but E04 is not "earliest unaccepted", it is the row this wave's mission brief explicitly names, the
same authorised departure Wave 3's own `WAVE_SCOPE.md` documents for E03+E07 ("the mission brief
itself authorises the pairing/selection — not a scope decision made unilaterally here"). This wave
follows that identical precedent for a single named row (E04).

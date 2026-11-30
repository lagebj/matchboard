# Gate E — Wave 3 Source Reconciliation (E03, E07)

Status: initiation documentation for Gate E Wave 3, produced before any implementation, following
the same required order Gate E W1/W2 used (recover sources → audit current state → scope →
implement).

## 1. Source bundle location and provenance

Same bundle as W1/W2, recovered on disk at:

```
.matchboard-work/Matchboard_Experience_Coding_Agent_Handoff_v0.5.5_2026-10-09/
```

Gitignored (`.gitignore:111`), not tracked by git. The bundle root (`00`–`09`) and
`programme_v054/` (`00`–`26`) remain two independent numbering schemes — see
`docs/ui-lab/gate-e-w1-candidates/SOURCE_RECONCILIATION.md` §1 for the full reconciliation table,
reused unchanged here. All documents this wave's mission brief names were located at the same
paths W1 already recorded:

| Document | Location | Status |
|---|---|---|
| `00_READ_ME_FIRST.md` | bundle root | FOUND |
| `02_AUTHORITY_SCOPE_AND_APPROVALS.md` | bundle root | FOUND |
| `01_APPROVED_PRODUCT_EXPERIENCE_CONTRACT.md` | `programme_v054/` | FOUND |
| `13_DISTINCTIVE_EXPERIENCE_REQUIREMENTS.md` | `programme_v054/` | FOUND |
| `17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md` | `programme_v054/` | FOUND |
| `21_FIXTURE_CAPTURE_AND_AUTHORITY.md` | `programme_v054/` | FOUND |
| `23_CANDIDATE_REVIEW_AND_APPROVAL_FORM.md` | `programme_v054/` | FOUND |
| `24_CONFLICT_AND_BLOCKER_REGISTER.md` | `programme_v054/` | FOUND |
| `25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv` | `programme_v054/` | FOUND |
| `26_CANDIDATE_MANIFEST_TEMPLATE.json` | `programme_v054/` | FOUND (superseded — see §4) |

## 2. The `09_SEASON_REVIEW.md` discrepancy (mission brief §2 "Known source discrepancy")

Confirmed exactly as the mission brief anticipated:

- `09_SEASON_REVIEW.md` **does not exist** anywhere in the
  `Matchboard_Experience_Coding_Agent_Handoff_v0.5.5_2026-10-09/` bundle (neither at the bundle
  root nor in `programme_v054/`) — this matches Gate E W1's own prior finding
  (`docs/ui-lab/gate-e-w1-candidates/SOURCE_RECONCILIATION.md` §1).
- A file of that exact name exists only in a separate, older, unrelated bundle:
  `.matchboard-work/matchboard_contextual_coach_workspace/09_SEASON_REVIEW.md`.
- That older bundle's content (`00_START_HERE.md` … `17_GOLDEN_REFERENCE_GUIDE.md`,
  `FULL_IMPLEMENTATION_SPEC.md`) is the product-owner-authored specification ADR-0157 cites
  directly as its own context source: "A product-owner-authored specification
  (`.matchboard-work/matchboard_contextual_coach_workspace/`, gitignored working bundle —
  decisions normatively sourced from there, matching ADR-0152/ADR-0155/ADR-0156's own sourcing
  precedent)". ADR-0157's slice **C7** is explicitly "Season Review (story-first Overview,
  Teams/Players/Development/Opportunity tabs, matrix/export as drill-down, season admin moved to
  League/admin, League entry point added)" and PR #765 implemented it.

**Reconciliation decision:** `09_SEASON_REVIEW.md` is **not part of the newer
`Matchboard_Experience_Coding_Agent_Handoff_v0.5.5_2026-10-09` handoff's own authority** (per the
mission brief's explicit instruction, "Do not silently treat it as part of the newer handoff
authority"). It is read here only as **background on what ADR-0157/PR #765 already built and
why**, i.e. the production baseline this wave audits in `CURRENT_STATE_AUDIT.md`, never as an
independent new requirement source. Where its UX detail (tab set, story-family list, "no
strongest/weakest ranking" rule, export preservation) matches what the newer handoff's register
row + XR requirements already demand, that is treated as **corroboration, not a separate
requirement** — there is no case in this wave where the two sources materially disagree (see §5).
Where the newer handoff's XR requirements (XR-A01 comparator, XR-A02 denominator/distribution)
ask for something the older document never specified and production never built, that is a gap
this wave addresses directionally (`CURRENT_STATE_AUDIT.md`, `VISUAL_VS_CURRENT.md`), not an
invented resolution of a contradiction — there was no contradiction, only an older document that
simply said less.

## 3. Gate E register — exact E03/E07 rows

From `programme_v054/25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv` (verbatim, `source_commit`
`b070df73664d816f1b0ebc61d54487a24044972e` for both rows, `status=Needs golden`,
`direction_status=DIRECTIONAL_ONLY`, `official_golden_status=NOT_READY`):

| ID | Surface | Required state | Viewports/themes | Primary acceptance question | Owner refs |
|---|---|---|---|---|---|
| E03 | Season Review / Story-first season evidence | Sparse+rich samples | Desktop dark + mobile light | 3–5 only if substantiated stories; distribution, evidence sample and comparators, details on demand (XR-A01 XR-A02 XR-A04 XR-V01) | season-review view model, ADR-0157 |
| E07 | Season review / Assistant Coach seasonal themes | At least two time windows versus insufficient sample | Desktop + mobile | Time-based team themes with sample/caveat, no made-up causal claims | Team season profile; recurring theme facts; cycle review |

These are reproduced verbatim from the same reference `docs/ui-lab/gate-e-w1-candidates/
SOURCE_RECONCILIATION.md` §3 already extracted (E01–E08) — no row is invented here.

## 4. `26_CANDIDATE_MANIFEST_TEMPLATE.json` remains superseded

Same conclusion as W1/W2 §4/§2: the v0.5.4 flat template is not used. This wave's
`candidate_manifest.json` follows the live Visual Authority Gate schema (ADR-0159's
comment-ledger model), matching the shape of the most recently merged Gate E W2 manifest
(`docs/ui-lab/gate-e-w2-candidates/candidate_manifest.json`).

## 5. XR requirements load-bearing for this wave

From `13_DISTINCTIVE_EXPERIENCE_REQUIREMENTS.md` (full normative wording read in full, not
inferred from IDs):

- **XR-A01** (comparison over time and meaningful baselines): "two compatible periods" is listed
  as a valid comparator type. E03's rich comparator panel and E07's earlier/recent window split
  both rely on this clause directly.
- **XR-A02** (distribution that explains opportunities): requires eligible denominator, scope,
  comparison window, planned-vs-actual distinction, unknown capture, and that aggregates
  reconcile to the shown filter. E03's distribution layer targets this.
- **XR-A04** (editorial selection and progressive disclosure): "the first view contains the most
  defensible relevant finding(s), not a fixed collection of metric cards" — already the real
  `buildSeasonReviewViewModel()`'s own behaviour; this wave verifies rather than reimplements it.
- **XR-V01** (measurable improvement over current product): requires a stated current-state
  deficiency, proposed difference, and user-impact proof per family — see `VISUAL_VS_CURRENT.md`.
- E07's owner refs ("Team season profile; recurring theme facts; cycle review") point at real,
  already-merged production modules (ADR-0156 Team Season Profile, `recurring-theme-facts.ts`,
  ADR-0156 development-cycle review) — confirmed present and reused unmodified; see
  `EVIDENCE_PROVENANCE.md`.

## 6. Source-recovery outcome

No source-recovery failure. Every required document was found at its expected path; the one
genuine gap (`09_SEASON_REVIEW.md`) was anticipated by the mission brief itself and resolved per
its own instruction (§2 above) rather than treated as a missing-source blocker.

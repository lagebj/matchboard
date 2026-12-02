# Gate E W6 (E06) — source reconciliation

## Official register row (verified against the CSV)

`25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv` row 30, reproduced here and cross-checked against the
Wave 1 copy in `docs/ui-lab/gate-e-w1-candidates/SOURCE_RECONCILIATION.md`:

| Field | Value |
|---|---|
| ID | E06 |
| Family | Settings and rules |
| Surface | Administrative workflow |
| Required states | Forms / edge states |
| Visual review | Desktop light + mobile dark |
| Primary acceptance question | Efficient density within same tokens, no false actions |
| Existing owners | settings, group/rules pages |
| Initial status | Needs golden |
| Direction status | DIRECTIONAL_ONLY |

Only E06 is authorised for Wave 6. E08 remains deferred. E01–E05 and E07 are existing wave
implementations and are not changed, except for the narrow Gate E index discoverability fix
(`src/app/dev/ui-lab/gate-e/page.tsx`) required by the brief §18 and applied here.

## Bundle recovery

Recovered from `.matchboard-work/Matchboard_Experience_Coding_Agent_Handoff_v0.5.5_2026-10-09/`:

- `00_READ_ME_FIRST.md`, `02_AUTHORITY_SCOPE_AND_APPROVALS.md` — authority model: the bundle is
  directional source material, not production authorisation; the repository's own ADRs and
  current source govern what is actually true today.
- `programme_v054/01_APPROVED_PRODUCT_EXPERIENCE_CONTRACT.md`,
  `03_WORKSPACE_OWNERSHIP_AND_MATCH_LIFECYCLE.md` — general experience contract; neither names
  Settings/Rules/Groups beyond what ADR-0157 already supersedes (see below).
- `13_DISTINCTIVE_EXPERIENCE_REQUIREMENTS.md`, `14_EXPERIENCE_REQUIREMENT_TRACEABILITY.csv` — no
  entries specific to administrative/Settings/Rules/Groups surfaces; E06's own register row is
  the operative requirement.
- `17_CONTEXT_LOCAL_INTERACTION_CONTRACT.md` — the general fixture-local-interaction contract
  (Save/Cancel/local validation, no production Server Action) that this wave's "preview only"
  banners and local-state-only forms implement.
- `21_FIXTURE_CAPTURE_AND_AUTHORITY.md`, `23_CANDIDATE_REVIEW_AND_APPROVAL_FORM.md`,
  `24_CONFLICT_AND_BLOCKER_REGISTER.md`, `25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv`,
  `26_CANDIDATE_MANIFEST_TEMPLATE.json` — superseded by this repository's current, live manifest
  schema (`docs/ui-lab/gate-e-w5-candidates/candidate_manifest.json` is the actual precedent
  followed here, not the handoff's template, per the brief's own instruction).

## Source precedence applied

1. **Official E06 register row** — governs scope: Settings discovery, Rules (valid + edge),
   Group access. Nothing else.
2. **Accepted ADRs** — govern existing domain behaviour:
   - ADR-0134/0136 — Touchline visual convergence; this wave reuses `Surface`, `SectionHeader`,
     `TabRail`, `TouchlineButton` rather than inventing new primitives.
   - ADR-0157 — Settings is the administration entry point for every member; Groups and Rules
     remain Settings subroutes, not a reintroduced "More" hub. `E06-SETTINGS` reproduces this.
   - ADR-0159 — Visual Authority Gate; this PR requests review via PR comment, never
     self-approves.
   - ADR-0161 — on-demand UI Lab capture; this wave registers scenarios for targeted capture,
     never bulk.
3. **Existing production implementations** — establish what currently works (see
   `CURRENT_STATE_AUDIT.md`). Where production behaviour and the brief's assumptions disagreed
   (the Rules import/export root-field contract), production source is authoritative and the
   disagreement is disclosed, not silently resolved — see `BLOCKERS.md`.
4. **Gate E W1–W5 candidates** — implementation precedent (manifest schema, page-shell
   convention, preview-only banner wording), not additional design authority.

No contradiction between these sources required escalation; the one real production defect found
(Rules import/export contract mismatch, confirmed by direct source inspection of
`src/app/api/rules/route.ts` and `src/lib/rules/validate-rules.ts`) is recorded in `BLOCKERS.md`
and filed as a GitHub issue rather than resolved here, per the brief's explicit instruction not to
fix production API behaviour in this wave.

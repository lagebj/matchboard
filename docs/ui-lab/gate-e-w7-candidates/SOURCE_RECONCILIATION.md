# Gate E W7 (E08) — Source reconciliation

## Official scope

Register row E08 (`25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv`, handoff bundle
`.matchboard-work/Matchboard_Experience_Coding_Agent_Handoff_v0.5.5_2026-10-09/programme_v054/`):

```
E08,E,Events and League,Structured squad proposal,
"Valid/invalid alternative, existing squads, provider failure",Desktop + mobile,
Squad proposal refers to unsided player roles but validates every exact match slot via canonical
eligibility and suitability (XR-P02),Event planning; League squad selection; Assistant Coach,
Needs golden,GATE_E,DIRECTIONAL_ONLY,NOT_READY
```

XR-P02 (`14_EXPERIENCE_REQUIREMENT_TRACEABILITY.csv`): "Exact tactical vs profile semantics",
traced by A06/A12/C06/E08, "Match lineups vs player summaries", "24 exact match positions and
bilateral central-line consideration under eligibility rules."

## Reconciling XR-P02 against current code

XR-P02's "24 exact match positions and bilateral central-line consideration" is implemented today
as `CANONICAL_TACTICAL_POSITIONS` (24 codes) and `UNSIDED_CENTRE_LINE_POSITIONS`/`CENTRE_LINE_TRIPLES`
(ADR-0154 §2/§3 and its centre-line follow-up) — not a new vocabulary this wave had to invent. The
register row's own acceptance text ("validates every exact match slot via canonical eligibility and
suitability") maps directly onto the existing automatic-eligibility gate
(`isAutomaticallyEligibleForRole()`/`AUTOMATIC_ELIGIBLE_TIERS`, ADR-0129 §7) and the existing
simultaneous-matching authority (`matchSlotsToCandidates()`, ADR-0129 §9-§11). No contradiction
was found between the register row, XR-P02, and the current canonical implementation — this wave
is squarely "wire a new advisory surface onto existing, unmodified canonical authorities," not
"extend the canonical model."

## ADR audit

| ADR | One-paragraph summary | Relevance to E08 |
|---|---|---|
| 0008 — Event-specific temporary squad planning | Establishes Event squads as temporary planning artifacts, generated from a shared player pool, tactic-aware rather than top-N-by-rating. | Confirms Event squads are not permanent teams — E08's Event fixtures must not be read as proposing changes to a `Team` row. |
| 0012 — Position-first event generation, read-only lineup board | The event's own selected formation is the only generation input; no alternative tactic suggestion; tertiary positions are emergency-only with visible notes. | Matches E08's own rule that the proposal never invents or overrides the match's real formation — `deriveExactTargetRole()` only ever reads the match's actual slot geometry. |
| 0088 — Plan→Run→Learn lifecycle ownership | Each lifecycle phase boundary (finalize/un-finalize, Run→Learn handoff) must have exactly one owning function, never reimplemented per call site. | E08 never writes a lifecycle transition; `match.editable`/`PLANNING_BOUNDARY_CLOSED` only *reads* the boundary (via the real `isPlanningBoundaryClosed()`), never decides or mutates it. |
| 0116 — Outfield role suitability and tactical-function evidence | Extends automatic planning to consider reasonable alternate outfield roles supported by attributes/declared positions/evidence — explicitly "do not create a second engine," reuse the existing suitability owner. | Directly governs E08's core design choice: reuse `classifyExactSuitability()`/`src/domain/positions/` rather than inventing a second suitability model for the proposal. |
| 0129 — Exact positional semantics and automatic-planning safety | The normative source for the exact-role matrix, automatic-eligibility tiers, and safe simultaneous matching (already read in full for this wave; see code citations throughout `EXACT_SLOT_VALIDATION_MATRIX.md`). | E08's entire validation pipeline is built directly on this ADR's functions. |
| 0134/0136 — Touchline visual identity / composition convergence | Establishes Touchline as the live production design system, including the canonical pitch-rendering contract. | E08 reuses `TouchlinePlanningPitch` (`06_CANONICAL_PITCH_RENDERING_CONTRACT.md`) rather than building a new renderer. |
| 0149 — Match Insights consolidation | Converged Match Insights/tactics presentation; established patterns for presenting AI-adjacent evidence without a dominating AI-branded panel. | Informs E08's "avoid large AI-branded panels / fake confidence percentages" visual rule (section 17). |
| 0152 — Coach learning loop | Defines the production `advisorResponseSchema` v2 contract, ephemeral-reference convention (`EPHEMERAL_REF_PATTERN`), and evidence-reference convention this wave's fixture-local types deliberately mirror without extending the real schema. | Source of the `P01`/`M01` ephemeral-ref convention and the "never automatic apply" principle E08 follows for its own disabled Apply control. |
| 0154 — Canonical tactical position model | The 24-code vocabulary, 5×6 grid, and compatibility projection onto the 12-role matrix (already read in full; see `src/domain/positions/roles.ts`/`grid.ts`/`compatibility-projection.ts`). | Directly underlies every exact-role derivation in this wave. |
| 0155 — Development context and evidence | Establishes coach-authored development observations as a distinct evidence class from AI-generated or canonical facts. | Informs the "evidence classification" requirement (section 23) — this wave's docs distinguish canonical fact, computed evidence, and synthetic provider-origin content. |
| 0157 — Contextual coach workspace convergence | Converges dashboards into a contextual workspace where intelligence appears beside the decision it informs, not on a separate AI/Insights destination. | Directly supports placing E08's advisory review inline with the match/squad context it addresses, rather than as a standalone "AI panel." |
| 0159 — Visual Authority Gate | Defines the human-approval ledger (PR comment) for UI Lab candidates; a coding agent must never self-approve. | Governs this PR's approval workflow — see the PR description's "Exact owner acceptance instructions." |
| 0161 — On-demand UI Lab capture | Screenshot capture is on-demand (`workflow_dispatch`), not automatic. | This wave does not request capture; reviewed via the live Test deployment per the standard process. |

ARR-0051 (`Selection`/`MatchLineup` are two unsynced competing models) was read in full. This wave
deliberately does not merge or resolve it — see `ELIGIBILITY_AUTHORITY_MATRIX.md`'s "ARR-0051
scoping" section for exactly which concern each fixture fact stands in for.

## Gaps and unresolved ambiguity (disclosed, not resolved here)

- The handoff bundle's manifest template (`26_CANDIDATE_MANIFEST_TEMPLATE.json`) predates this
  repository's current manifest schema (confirmed against the live E06 manifest,
  `docs/ui-lab/gate-e-w6-candidates/candidate_manifest.json`) — this wave's
  `candidate_manifest.json` follows the live schema, per the brief's own instruction that "the
  current repository's manifest schema supersedes the older handoff template."
- No ADR explicitly defines an `assistantCoachState` vocabulary for a non-AI-integrated,
  fully-synthetic candidate; this wave's manifest uses a disclosed custom value
  (`SIMULATED_ONLY`) rather than overloading the real production vocabulary
  (`off`/`empty`/`fresh`/`stale`/`unavailable`, `src/lib/touchline/presentation/
  today-assistant-coach.ts`) for a surface that never calls the real Assistant Coach at all.

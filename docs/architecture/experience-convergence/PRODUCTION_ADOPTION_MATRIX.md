# Production Adoption Matrix

Every adoption unit, grouped by gate and theme, with its implementation classification. "Adoption
unit" groups one or more scenario IDs that share a target production surface and a single
coherent piece of work — not a 1:1 mapping to manifest entries. Full technical/domain contracts
and acceptance criteria for each unit are in `PRODUCTION_CONTRACTS.md`; this matrix is the
at-a-glance index plus the classification rationale.

Classifications (per the brief):
`ALREADY_CONFORMANT` · `PRESENTATION_ADOPTION` · `PRESENTATION_REFACTOR` · `DOMAIN_INTEGRATION` ·
`NEW_CAPABILITY` · `POLICY_DECISION_REQUIRED` · `APPROVAL_REQUIRED`

A unit can carry more than one classification when it bundles sub-parts of different kinds — the
brief asks to split those into separate adoption units with explicit dependencies; this matrix
does that via lettered sub-units (e.g. `AU-A6a`/`AU-A6b`, `AU-D1a`/`AU-D1b`).

## Gate A — Foundational experience

| Unit | Scenarios | Target production surface | Classification | One-line gap |
|---|---|---|---|---|
| `AU-A1` | A01, A02 | Touchline shell / Today match card, Match Details header | `ALREADY_CONFORMANT` | None — pure read-only recomposition of shipped, unmodified components. |
| `AU-A2` | A03-S1..S4 | Round Board / Today decision card | `PRESENTATION_ADOPTION` | Domain logic (`isPlanningBoundaryClosed` etc.) is correct and real; no production component renders this situation/action/consequence/reason anatomy yet. |
| `AU-A3` | A04-S1..S6 | Player Detail / Match Details evidence surfaces | `PRESENTATION_ADOPTION` + `POLICY_DECISION_REQUIRED` | Reuses real evidence engine read-only; conflicting-source-value resolution rule (A04-S4) has no owner-approved priority order. |
| `AU-A4` | A06 | `TouchlinePositionMap` (Player Detail) | `PRESENTATION_REFACTOR` | Shipped component currently renders perspective/tactical, not the approved flat 3×6 profile projection. |
| `AU-A5` | A12 | `PlayerEditorForm` position picker | `PRESENTATION_REFACTOR` + `POLICY_DECISION_REQUIRED` | Still exposes the full 24-code `CANONICAL_TACTICAL_POSITIONS` vocabulary (ADR-0154); approved design needs a 14-role primary/secondary/tertiary picker — migration plan for existing stored 24-coded data is undecided. |
| `AU-A6a` | A07-S1..S6 | Match Details lineup editor (`assignPlayerToSlot`) | `DOMAIN_INTEGRATION` | Real action exists for assign/reserve/save; optimistic-concurrency "CONFLICT" state is illustrative only — `MatchLineupAssignment` has no revision/version field (`prisma/schema.prisma`). |
| `AU-A6b` | A07-S4 (conflict sub-case) | Same | `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED` | Needs a schema decision (revision/fingerprint field) shared with `AU-B5` and `AU-A9`. |
| `AU-A7a` | A09-S6 | Today quick-add (match-day) | `PRESENTATION_ADOPTION` | Real action (`addLeagueMatchHelperAction`, ADR-0077) already exists. |
| `AU-A7b` | A09-S1..S5 | Today quick-add (planned-selection) | `NEW_CAPABILITY` | No production equivalent at all; open policy question on an automated RSVP-deadline rule. |
| `AU-A8` | A05, A08 | Player Detail Assistant Coach region | `PRESENTATION_REFACTOR` | Real pipeline/gating/actions already exist; `AssistantCoachHypothesisPanel` self-fetches via `useOrgSlug()` and is not fixture-injectable — needs a props-injection seam, not new logic. |
| `AU-A9` | A10-* | Structured lineup proposal review | `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED` | No structured mutation payload exists anywhere in production (`PlannedMatchAdvisorViewModel` only carries free-text `insights`). Same schema-ownership decision as Gate E's `AU-E8` (E08) — track as one decision, not two. |
| `AU-A10` | A11-* | Qualitative evidence extraction & guarded profile-change review | `DOMAIN_INTEGRATION` | **Reconciliation note:** read in isolation, A11's guarded-approval step appears to contradict ADR-0139's "automatic, no-approval" evidence-driven evolution — but **ADR-0160** (Accepted 2026-11-23, discovered via the Gate D reconciliation pass, not visible to the Gate A pass) already decided that primary-position changes require coach approval, directionally superseding ADR-0139 on exactly this point. A11 is therefore implementation work against an already-made decision (same bucket as `AU-D3`), **not** a request for a new architecture decision. What ADR-0160 explicitly left open (and Gate F does not resolve) is whether the deleted `PlayerProfileSuggestion` schema (ARR-0049) is revived verbatim or redesigned fresh — see `DECISION_REGISTER.md`. |

## Gate B — Match experience

| Unit | Scenarios | Target production surface | Classification | One-line gap |
|---|---|---|---|---|
| `AU-B1` | B01, B01-AFTER, B02, B03, B04 | Match Details (planning/in-progress/completed) | `PRESENTATION_ADOPTION` | Real, unmodified production components already own this; `MatchTacticsPanel`/`PlannedPlayingTimePanel`/`CoachingIntentSelector`/`MatchFormatOverrideControls`/`CompletedMatchAdvisorPanel` are self-fetching/mutating — need an injection seam to adopt, not new domain logic. |
| `AU-B2` | B05, B05-COMPLETED | Post-match Report lifecycle | `ALREADY_CONFORMANT` (domain) + `PRESENTATION_REFACTOR` (fix) | ARR-0034 already unified League/Event post-match UI. Candidate found and disclosed two real open defects: issue #809 (no actions-injection seam) and #810 (duplicate unresolved-report banners) — must be fixed with or before adoption. |
| `AU-B3a` | B06-LEAGUE-BEFORE, B06-LEAGUE-AFTER | League Match Details | `ALREADY_CONFORMANT` | Real production route already exists. |
| `AU-B3b` | B06-EVENT-BEFORE, B06-EVENT-AFTER | Event Match Details | `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED` | No dedicated Event Match Details route exists; open issue #696 ("Match Insights domain layer has no Event equivalent"). Blocked on: does Event get a standalone route, or does parity stop at the shared post-match shell? |
| `AU-B4` | B07-HISTORICAL-PATTERN, B07-TRIVIAL-FACT | Assistant Coach longitudinal match context | `PRESENTATION_ADOPTION` (trivial-fact) + `NEW_CAPABILITY` (historical-pattern drilldown) | Production's Advisor pipeline doesn't yet persist/expose evidence at the 6-`SourceRecord` drilldown granularity the historical-pattern candidate demonstrates. |
| `AU-B5` | B08-BEFORE, B08-LIVE, B08-AFTER, B08-REPORT-DRAFT, B08-REPORT-COMPLETED | Full match lifecycle surface | `ALREADY_CONFORMANT` (live reporting itself, ADR-0138) + `POLICY_DECISION_REQUIRED` | Live reporting domain logic is already correct and canonical; B08-LIVE's UI stand-in is a fixture limitation, not a production gap. The real blocker spanning B01/B08: **ARR-0051** (Selection vs. MatchLineup, two unsynced "who's playing" models) is `Identified`, undecided — any lineup-touching adoption unit must treat this as blocking, shared with `AU-A6a`. |

## Gate C — Coaching decisions

| Unit | Scenarios | Target production surface | Classification | One-line gap |
|---|---|---|---|---|
| `AU-C1` | GATE-C-W1-C01, C02, C03-* (7) | `/o/[orgSlug]/today` | `ALREADY_CONFORMANT` + `PRESENTATION_REFACTOR` | This wave found and fixed 3 real production defects directly against the live surface (contradictory quiet/matchday messaging, busy-day chronology, readiness duplication). "Tactics readiness" is hardcoded `UNKNOWN` — no real signal exists yet (disclosed data gap, not presentation). |
| `AU-C2` | GATE-C-W2-C04, C05 | `/o/[orgSlug]/rounds/[matchRoundId]` | `ALREADY_CONFORMANT` + `PRESENTATION_REFACTOR` | Real production adapter already wired; 7 real defects found/fixed against production code in remediation (stale `resolvable` flag, impossible warning code, missing boundary guard, etc.). Pre-existing issue #830 (desktop grid overflow) is out of scope but blocks full acceptance. |
| `AU-C3a` | GATE-C-W2-C06 (dense allocation) | Same | `PRESENTATION_REFACTOR` | — |
| `AU-C3b` | GATE-C-W2-C06 (exact-position precision sub-case) | Same | `POLICY_DECISION_REQUIRED` | `Selection` has no position field at all (verified against `prisma/schema.prisma`). Undecided: narrow Round Board to assignment-only + navigate to Lineup for exact verification (recommended), or add new schema/weaker-precision display. |
| `AU-C4` | GATE-C-W3-C07-OFF/ON/EMPTY/ERROR/STALE | `/o/[orgSlug]/today` Assistant Coach panel | `DOMAIN_INTEGRATION` | Confirmed: Today has **no** real Assistant Coach data loader at all (`today/page.tsx` never passes `assistantCoachContext`). Needs the real 3-layer capability gate, a new situational hypothesis-computation scope, fingerprint-based freshness, and wiring — `C07_PRODUCTION_INTEGRATION_GAP.md` names ADR-0157 §4/§6 and ADR-0155 step B7 as the decisions to extend. |
| `AU-C5a` | GATE-C-W3-C08-A/B/C | Today same-day quick-add | `PRESENTATION_ADOPTION` (partial) | Display-only fixtures; no browser-level journey connects display to the real mutation yet. Real defect found and fixed: guest-add actions lacked a cancelled-match guard (now fixed via `requireMatchNotCancelled()`). |
| `AU-C5b` | (no fixture — C08-D/E) | Live-reporting pre-match package | `NEW_CAPABILITY` | Issue #842 (OPEN): guests are entirely absent from `getLiveMatchPreMatchPackageAction` — cannot be selected for a live event. |

## Gate D — Player intelligence

| Unit | Scenarios | Target production surface | Classification | One-line gap |
|---|---|---|---|---|
| `AU-D1a` | GATE-D-W1-D01-AGREEING/DIVERGING | Player Detail Overview/Evidence | `PRESENTATION_ADOPTION` | Exact-tactical mount already shipped, unmodified. |
| `AU-D1b` | GATE-D-W1-D02-POPULATED/SPARSE | Same | `NEW_CAPABILITY` | 14-role `ProfileRoleSummary`/consolidated-share view: `collapseTacticalToProfile` has zero production callers; production's `buildEvidenceStories()` never actually populates `positionShares` — needs a real data source, not just UI reuse. |
| `AU-D2` | GATE-D-W1-D04-FULL/PARTIAL | Player Detail match coverage (`player-match-timeline.tsx`) | `ALREADY_CONFORMANT` | None disclosed — lowest-risk unit in Gate D. |
| `AU-D3` | GATE-D-W1-D08-STRONG/CONFLICT | Primary-position coach-approval proposal review | `DOMAIN_INTEGRATION` | ADR-0160 (Accepted) already decided the policy (coach must approve primary-position changes); `evolvePlayerPositionProfile()` still auto-writes today. Needs: pending-proposal schema state, service change to stop auto-write, review UI wired to a real Server Action. |
| `AU-D4` | GATE-D-W1-D07-AUTOMATIC/MATERIAL/REBASE | Attribute materiality/approval + manual-edit rebase | `ALREADY_CONFORMANT` (D07-AUTOMATIC presentation) + `DOMAIN_INTEGRATION` (MATERIAL/REBASE) | ADR-0160 decided materiality thresholds and per-attribute (not player-level) rebase; needs a schema migration for per-attribute `evidenceCutoverAt` plus a materiality-policy service layered on ADR-0092's accumulator. |
| `AU-D5` | GATE-D-W1-D09-LINEAGE/AMBIGUOUS | Evidence lineage / supersession display | `PRESENTATION_ADOPTION` | Backend (`qualitative-evidence-service.ts`) already correct and unmodified; genuinely new, low-risk presentation. |
| `AU-D6a` | GATE-D-W2-D03-*, D06-* | Assistant Coach development hypothesis & cross-source synthesis panel | `ALREADY_CONFORMANT` | Core panel (`assistant-coach-hypothesis-panel.tsx`) real, unmodified, reused directly. |
| `AU-D6b` | (same scenarios, evidence-inspection sub-case) | Same | `NEW_CAPABILITY` | Issue #845 (OPEN): `EvidenceRef` has no navigable source-detail capability. Issue #846 (OPEN): OFF/EMPTY/ERROR/STALE collapse into silent absence — a coach cannot distinguish "AI unavailable" from "no evidence yet." |
| `AU-D6c` | Same | Same | `DOMAIN_INTEGRATION` | Promote/Dismiss actions are simulated — no real Server Action or persisted hypothesis-decision record exists to adopt. |

## Gate E — Complete-product convergence

| Unit | Scenarios | Target production surface | Classification | One-line gap |
|---|---|---|---|---|
| `AU-E1` | GATE-E-W1-E01-MID-SEASON/SEASON-CLOSED | League Surface route | `ALREADY_CONFORMANT` | Zero new/directional presentation — 100% real, shipped code (ADR-0144) behind a fixture-safe mount. Pre-existing ARR-0035 (unscoped hrefs) disclosed, not fixed. |
| `AU-E2a` | GATE-E-W2-E02-* | A hypothetical Event-day timeline | `NEW_CAPABILITY` | No Event Match Detail route or per-match selection exists in production at all. |
| `AU-E2b` | Same | Same | `PRESENTATION_REFACTOR` | Candidate's lifecycle projection intentionally corrects real production mislabeling of DRAFT/REPORTED/cancelled/simultaneous states; confirmed still-open issues #852 (kickoff/label overlap) and #853 (an E02-specific unqualified "FT" label, distinct from the Gate-B-era instance PR #855 already fixed). |
| `AU-E3` | GATE-E-W3-E03-RICH/SPARSE | `/o/[orgSlug]/season` Season Review | `ALREADY_CONFORMANT` (base) + `NEW_CAPABILITY` (comparator) | Base surfaces are real/unmodified; a season-over-season comparator panel has no input in `buildSeasonReviewViewModel()` today. |
| `AU-E7` | GATE-E-W3-E07-INSUFFICIENT/TWO-WINDOWS | Season Review Team Patterns tab | `ALREADY_CONFORMANT` (base) + `NEW_CAPABILITY` (per-window breakdown) | Base surface real/unmodified (ADR-0156); `TeamPatternsTab` never renders a per-window pattern breakdown today. |
| `AU-E4` | GATE-E-W4-E04-KNOWN/UNKNOWN | Opponent Detail ↔ Match Preparation | `ALREADY_CONFORMANT` (compact memory widget) + `PRESENTATION_ADOPTION` (Opponent Detail panel) | Four confirmed, still-open production defects this wave discloses but does not fix: issue **#859** (`buildOpponentContext()` can fabricate a 0-0 draw; admits future/cancelled fixtures), issue **#860** (no link back to the match being prepared), **ARR-0055** (two unreconciled tactical-tendency presentation systems), **ARR-0056** (two unreconciled score sources, `OpponentSportingEvidence` vs. `PostMatchReport`). All four are prerequisites for this unit, not inherited debt it can carry forward. |
| `AU-E5` | GATE-E-W5-E05-FOCUS/MOVEMENT/HISTORY | Team Detail (tab-rail replacing the 7-card metric strip) | `PRESENTATION_REFACTOR` | Real, unmodified domain functions (`team-focus.ts`, `team-season-profile/*`) behind a genuinely different information layout. HISTORY tab specifically blocked on issue **#862** (confirmed OPEN — `finalizedRounds` query has no `leagueSeasonId` filter). |
| `AU-E6` | GATE-E-W6-E06-SETTINGS/RULES-VALID/RULES-EDGE/GROUP-ACCESS | `/settings` and rules administration | `PRESENTATION_ADOPTION` | Real validator (`validate-rules.ts`) and action logic faithfully reproduced. This research pass found and filed a **new** confirmed-open defect, issue **#865**: `GET /api/rules`'s own export envelope fails `POST /api/rules`'s own import validation at the root-field level — a real round-trip bug. |
| `AU-E8` | GATE-E-W7-E08-* | Structured squad proposal & exact-slot validation | `NEW_CAPABILITY` + `POLICY_DECISION_REQUIRED` | See `PRODUCTION_CONTRACTS.md`'s full 9-point breakdown (required by the Gate F brief). Blocked on `DR-1`, `DR-3`, `DR-4`. |

No Gate E W1–W6 theme requires a new architectural decision — every gap above is either a
disclosed, filed, still-open defect or an explicitly directional UI-Lab-only addition with no
production precedent. `AU-E8` is the sole Gate E unit genuinely blocked on open architecture.

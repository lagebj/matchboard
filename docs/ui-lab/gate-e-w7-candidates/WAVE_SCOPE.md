# Gate E W7 — Wave scope

## Official scope

Register row **E08** (`25_OFFICIAL_GOLDEN_WAVE_REGISTER.csv`), family "Events and League", surface
"Structured squad proposal". Required states: valid/invalid alternative, existing squads, provider
failure. Required viewports: desktop + mobile. Primary acceptance text: "Squad proposal refers to
unsided player roles but validates every exact match slot via canonical eligibility and suitability
(XR-P02)." Direction status: `DIRECTIONAL_ONLY`.

E08 is the final outstanding scenario in the official Gate E register — after this wave, every
official Gate E row (E01–E08) has a directional UI Lab candidate.

## What this wave is

A single UI-Lab-only design candidate (`src/app/dev/ui-lab/gate-e/e08-squad-proposal/`) that:

- represents a synthetic, fixture-local "structured squad proposal" (a provider-origin suggestion
  carrying unsided player-role intentions), clearly labelled as simulated and never calling a real
  provider;
- validates every proposed participant against real canonical exact-position functions
  (`src/domain/positions/`) and, for League context, the real pure eligibility functions
  (`getTargetTeamEligibility`, `canMoveForRole`, `isPlanningBoundaryClosed`);
- reproduces (does not call — see `ELIGIBILITY_AUTHORITY_MATRIX.md`) Event match eligibility's
  decision rule, since the real function is DB-backed;
- never mutates `Selection`, `MatchLineup`, `EventSquadPlayer`, or any other production record;
- demonstrates all four required states (valid, invalid ×10, existing squads, provider failure)
  across both Event and League contexts.

## What this wave is not

- Not a production AI capability, wire-schema change, or provider integration.
- Not a change to the exact-position matrix, formation geometry, or automatic-eligibility
  threshold — every canonical function is imported and called, never modified.
- Not a resolution of ARR-0051 (`Selection`/`MatchLineup` duplication) — this wave explicitly keeps
  League's `Selection` (role/eligibility) and `MatchLineup` (on-pitch slot) as the two separate
  concerns ARR-0051 describes, and documents which one each fixture fact stands in for.
- Not a new pitch renderer — reuses `TouchlinePlanningPitch` via a thin adapter.

## Candidates

| Scenario ID | Route |
|---|---|
| `GATE-E-W7-E08-VALID` | `/dev/ui-lab/gate-e/e08-squad-proposal/valid` |
| `GATE-E-W7-E08-INVALID` | `/dev/ui-lab/gate-e/e08-squad-proposal/invalid` |
| `GATE-E-W7-E08-EXISTING` | `/dev/ui-lab/gate-e/e08-squad-proposal/existing` |
| `GATE-E-W7-E08-PROVIDER-FAILURE` | `/dev/ui-lab/gate-e/e08-squad-proposal/provider-failure` |

All four remain under the official E08 register row. `VALID` and `EXISTING` include a live
Event/League context switch; `INVALID` demonstrates all ten required invalid-case facts against the
League context (see `SCENARIO_REGISTER.md` for why, and `EXISTING_ASSIGNMENT_PRESERVATION.md` for
the Event-context existing-squad coverage).

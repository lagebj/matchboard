# Gate E W7 (E08) — Current-state audit

## A. Event planning

| File | Relevant finding |
|---|---|
| `src/lib/events/event-squad-generation.ts` | `generateEventSquads()` is the real automatic squad-fill engine — broad-position based (`BroadPosition`/`FormationSlotRequirement.acceptedPositions`), rating-weighted, with locked/manual assignments protected via `lockedAssignments`. Not the exact-position authority; E08 does not call this. |
| `src/lib/events/event-validation.ts` | `validateEventPool()` is the real readiness/sufficiency check. When `formationSlots` carry real `gridX`/`gridY` geometry, it already calls `computeExactFormationCoverage()` (ADR-0129 §12) — proof that Event squads genuinely do carry real formation geometry when a formation is selected, and that the exact-coverage authority is already the production pattern for Event, not something E08 introduces new. |
| `src/lib/events/event-match-eligibility.ts` | `getEligibleEventMatchPlayers()`/`assertEligibleEventMatchPlayer()` are the real, GuestPlayer-aware Event match eligibility owners — **DB-backed** (`db.eventMatch.findFirst`), cannot run from a UI Lab fixture. Decision rule: squad member, or an approved support/helper assignment (`EventMatchSupportAssignment`), minus anyone marked unavailable for that specific match. E08 reproduces this rule, documented as a gap (`ELIGIBILITY_AUTHORITY_MATRIX.md`). |
| `src/lib/events/event-squad-fill.ts` | `computeEventSquadFillPlan()` — the real non-destructive "fill remaining places" operation (preserves every existing assignment, fills each squad's own residual target/min/max). Not called by E08; listed in `BLOCKERS.md`'s capability-preservation note as a real capability this wave does not reproduce. |
| `src/lib/events/event-squad-readiness.ts` | `computeEventSquadReadiness()` — pure adapter from `EventSquad` rows to a readiness view-model (current count vs. target, goalkeeper coverage). Not called directly; E08's own "existing plan" summary covers the same concern at the fixture level. |
| `src/app/(app)/events/[eventId]/event-detail.tsx`, `actions.ts`, `event-squad-commit-actions.ts` | The real Event mutation surface (Server Actions). Not imported by any E08 file — confirmed by grep (no `actions.ts`/`event-squad-commit-actions.ts` import anywhere under `e08-squad-proposal/`). |

Event squads are confirmed temporary planning objects (ADR-0008) — E08's Event fixtures model a
`EventSquad`/`EventMatch` pair, never a permanent `Team`.

## B. League planning

| File | Relevant finding |
|---|---|
| `src/lib/selection/get-target-team-eligibility.ts` | `getTargetTeamEligibility()` — **pure function**, no `db` access. Decides CORE / path-based SUPPORT or DEVELOPMENT / not-allowed from `coreTeamId`, `nonRotatable`, and a target team's active path destinations. Called directly, unmodified, by `e08-validation.ts`'s `leagueEligibility()`. |
| `src/lib/selection/rotation-path-policy.ts` | `canMoveForRole()`/`getValidPathForRole()` — **pure functions**. Non-rotatable players are rejected before any path is even consulted. Called directly, unmodified. |
| `src/lib/selection/planning-boundary.ts` | `isPlanningBoundaryClosed()` — **pure function** (the pure half of `isMatchPlanningEditable()`, whose DB-reading half is not called from a UI Lab fixture). Closing conditions: cancelled match, a persisted close marker, an active live session, a non-`NONE` report status, or kickoff already passed. `deriveMatchLifecycleStatus()` in the same file documents the `hasPassed` vs. a real `startsAt <= now` instant-check distinction (the exact bug class behind PR #600, noted in memory) — E08's own `match.editable` fixture fact is deliberately a plain boolean standing in for this function's *output*, not a re-derivation of `hasPassed`. |
| `src/lib/selection/round-availability.ts` | `getRoundAvailabilityResolver()` — resolves live vs. historically-captured availability (ADR-0121). E08's `availableForMatch` fixture fact stands in for this resolver's *output* for an open (non-finalized) round, which is this wave's only scenario shape. |
| `src/lib/selection/compute-plan-integrity.ts` | `computeRoundPlanIntegrity()` — the real round-level plan-integrity signal generator (below-minimum squads, unavailable-but-selected players, duplicate/missing-opportunity signals). Not called; E08's own blocking-issue list is scoped to the proposal it is validating, not the whole round's integrity. |
| `src/lib/selection/manual-draft-edit.ts`, `src/components/round/round-board.tsx` | The real League mutation/display surface. Not imported by any E08 file. |

No `MatchLineup`/`Formation`/`FormationSlot` Prisma query is made from E08 — the shared 7-slot
formation is a fixture object with the same `{roleType, gridX, gridY}` shape `FormationSlot`
carries, read by the same canonical functions, never a database row.

## C. Positional suitability (already covered, summarized here for completeness)

`src/domain/positions/` is the single owner of the 24-code canonical vocabulary (`roles.ts`),
grid→position derivation (`grid.ts`), the compatibility projection onto the 12-role matrix
(`compatibility-projection.ts`), the directed suitability matrix and automatic-eligibility tiers
(`matrix.ts`), formation-slot→target-role derivation (`slot-target.ts`), player→target suitability
(`suitability.ts`), and deterministic simultaneous matching (`matching.ts`,
`formation-coverage.ts`). `src/domain/team-composition/proposal-validation.ts` (broad
team-composition fit) is a genuinely different, broader question — E08 does not use it as a
substitute for exact-slot authority, consistent with the brief's explicit warning.

## D. AI and Assistant Coach

| File | Relevant finding |
|---|---|
| `src/lib/ai/contracts.ts` | `advisorResponseSchema`'s building blocks (`confirmDevelopmentObservationActionSchema`, `clarificationPromptSchema`, the insight-kind/analysis-role wire enums) are all insight-shaped — observations, attention items, opportunities, development suggestions with at most one clarification prompt and one confirm-development-observation action. **There is no squad-allocation, lineup-proposal, or multi-player-assignment schema anywhere in this file.** `EPHEMERAL_REF_PATTERN` (`/^[A-Z]\d{2,4}$/`) and `EVIDENCE_REF_PATTERN` are the real ephemeral-reference conventions E08's fixture types deliberately mirror. |
| `src/app/dev/ui-lab/gate-c/c07-assistant-coach-fallback/` | Precedent for presenting provider failure in this codebase's UI Lab pattern: one `TodayAssistantCoachContext`-shaped fixture per state (`off`/`empty`/`fresh`/`stale`/`unavailable`), reusing the real `AdvisorPanelUnavailable` component, never a page-level error or retry loop. E08-PROVIDER-FAILURE follows the same tone and the same five-ish-state shape, using its own disclosed `ProviderFailureStatus` union (`NOT_CONFIGURED`/`UNAVAILABLE`/`TIMEOUT`/`INVALID_OUTPUT`/`STALE`) rather than reusing the production type, since E08's provider concept does not exist in production at all. |

**Conclusion, matching the brief's own framing exactly:** the production `advisorResponseSchema`
is an insight contract, not a structured squad-allocation contract. This wave does not modify it,
does not extend it, and does not create a production AI capability — `SquadProposalPayload`
(`e08-fixture-types.ts`) is a wholly separate, UI-Lab-only, clearly labelled synthetic type.

## Required audit matrix

See `ELIGIBILITY_AUTHORITY_MATRIX.md` for the full question-by-owner-by-responsibility table.

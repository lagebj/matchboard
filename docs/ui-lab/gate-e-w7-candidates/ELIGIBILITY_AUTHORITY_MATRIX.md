# Gate E W7 (E08) — Eligibility authority matrix

| Question | Canonical owner | E08 responsibility |
|---|---|---|
| Is this player available for this match? | League: `FixtureParticipant.availableForMatch` (stands in for `Player.currentAvailability`/`Availability`, read by `getRoundAvailabilityResolver`, `src/lib/selection/round-availability.ts`). Event: same field (stands in for `getUnavailableParticipantIdsForMatch`, `src/lib/events/event-match-availability.ts`). | Consume as a fixture fact; blocking `UNAVAILABLE_PLAYER` if false. PR #867 remediation (E08-R1): this check, and every other L2 check on this row, now also runs over every **protected** assignment (via `validateProtectedAssignment()`), not only newly proposed players — an unavailable protected player now blocks (`PROTECTED_ASSIGNMENT_INELIGIBLE`) rather than remaining silently valid. |
| Can this player join this League match? | **Real, imported, unmodified** `getTargetTeamEligibility()` (`src/lib/selection/get-target-team-eligibility.ts`) + `canMoveForRole()` (`src/lib/selection/rotation-path-policy.ts`) — both pure functions, called directly against fixture-shaped `Player`/`Team`/rotation-path objects. | Call the real functions (`leagueEligibility()` in `e08-validation.ts`); never re-implement the core/path/non-rotatable decision. |
| Can this player join this Event match? | `assertEligibleEventMatchPlayer()` (`src/lib/events/event-match-eligibility.ts`) — **DB-backed** (`db.eventMatch.findFirst`), cannot run outside a server request. | **Documented gap**: `eventEligibility()` reproduces the same decision rule (squad member / approved support helper / neither) against the fixture-local `eventMembership` fact, clearly commented as a reproduction, not a call. PR #867 remediation (E08-R4): rewritten as a positive allowlist (`"SQUAD"`/`"HELPER"` only grant eligibility) — the previous negative check against `"NONE"` failed OPEN for an `undefined`/unrecognised value, since `eventMembership` is optional on `FixtureParticipant`. |
| Is a League player blocked by a same-round conflict? | `compute-plan-integrity.ts` / the Round Board's own draft logic consult every match in the round. | `match.sameRoundConflicts` fixture fact; blocking `SAME_ROUND_CONFLICT`. |
| Is this an eligible exact position? | **Real, imported, unmodified** `classifyExactSuitability()`/`isAutomaticallyEligibleForRole()` (`src/domain/positions/suitability.ts`). | Call directly; never copy the matrix. |
| Can all slots be filled simultaneously? | **Real, imported, unmodified** `matchSlotsToCandidates()` (`src/domain/positions/matching.ts`). | Call directly over the open (non-protected) required slots and the eligible candidate pool. |
| Is the planning boundary open? | **Real, imported, unmodified** `isPlanningBoundaryClosed()` (`src/lib/selection/planning-boundary.ts`) — the pure half of `isMatchPlanningEditable()`; the DB-reading half is not called (no `db` access from a UI Lab fixture). | `match.editable`/`match.editableReason` are fixture facts a caller would derive from `isPlanningBoundaryClosed()`'s own output shape; blocking `PLANNING_BOUNDARY_CLOSED` when closed. |
| Can the proposal be applied? | The real coach mutation workflow (`draft-selection-actions.ts`, `lineup-actions.ts`, `event-squad-commit-actions.ts`). | **Never executed.** The "Apply proposal" control is permanently disabled (section 8/18). |

## Event vs. League — kept genuinely separate

`leagueEligibility()` and `eventEligibility()` are two independent functions reading two
independent fixture facts (`coreTeamRef`/`nonRotatable`/rotation paths vs. `eventMembership`).
`e08-validation.test.ts`'s "Event and League produce different eligibility outcomes for the same
player (P15)" proves `P15` is rejected by each context for its own, context-specific reason — never
a shared stand-in eligibility check.

## ARR-0051 scoping

This wave does not merge or resolve `Selection`/`MatchLineup` (ARR-0051). League facts in this
fixture stand in for `Selection`'s role/eligibility concern (core/support/development, same-round
conflict, availability); `MatchLineup`/`FormationSlot` geometry is what the shared 7-slot formation
stands in for on the League side. Both remain the two separate concerns ARR-0051 describes — this
wave adds no third persistent model, and nothing here is written back to either.

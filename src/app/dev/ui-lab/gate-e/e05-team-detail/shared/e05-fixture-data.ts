import { createHash } from "node:crypto";
import type { FixtureIdentity } from "@/app/dev/ui-lab/gate-a/shared/fixture-identity";
import type { E05Fixture, E05HistoryRound, E05MovementEntry, E05RoundCoreSelection, E05TeamFocusRow } from "./e05-fixture-types";
import { e05SummaryPatterns } from "./e05-pattern-fixture";
import { computeCoreCount } from "./e05-core-selection";

/**
 * Gate E W5 (E05) — the one shared fixture family for all three candidates
 * (GATE-E-W5-E05-FOCUS/MOVEMENT/HISTORY), per mission brief §7 "Do not construct unrelated
 * datasets simply to make each screenshot visually interesting." Same team, same group, same
 * selected League Season, same players, one reconciled sequence of rounds — see
 * `docs/ui-lab/gate-e-w5-candidates/DATA_TRUTH_AND_FIXTURES.md` for the full reconciliation
 * table (which movement ties to which history round).
 */

export const now = new Date("2026-11-15T08:00:00.000Z"); // 09:00 Europe/Oslo (CET)

export const team = {
  teamId: "team-gate-e-w5-lions",
  teamName: "Lions U12",
  groupSlug: "eagles-u12-group",
  groupName: "Eagles U12 Group",
};

export const season = {
  periodId: "season-gate-e-w5-autumn-2026",
  periodLabel: "Autumn 2026",
};

/**
 * Four focuses: two active (one with a long context, one with no context — the brief's required
 * "one focus with no additional context" case), one completed, one closed. Distinct start/
 * completion/closure dates, different context lengths (brief §8 "Required fixture").
 */
export const focuses: E05TeamFocusRow[] = [
  {
    id: "focus-w5-1",
    statement: "Build out from the back under press",
    context:
      "Conceded twice this season from rushed clearances under an immediate press inside our own third — want calmer first touches and clearer passing lanes out of defence.",
    status: "ACTIVE",
    startedAt: "2026-10-20T00:00:00.000Z",
    completedAt: null,
    closedAt: null,
    linkedIntentId: null,
  },
  {
    id: "focus-w5-2",
    statement: "First-touch control in tight channels",
    context: null,
    status: "ACTIVE",
    startedAt: "2026-11-03T00:00:00.000Z",
    completedAt: null,
    closedAt: null,
    linkedIntentId: null,
  },
  {
    id: "focus-w5-3",
    statement: "Set-piece marking assignments",
    context: "Short block ahead of the derby fixture.",
    status: "COMPLETED",
    startedAt: "2026-09-01T00:00:00.000Z",
    completedAt: "2026-09-29T00:00:00.000Z",
    closedAt: null,
    linkedIntentId: null,
  },
  {
    id: "focus-w5-4",
    statement: "High press trigger timing",
    context: "Superseded by first-touch work.",
    status: "CLOSED",
    startedAt: "2026-08-10T00:00:00.000Z",
    completedAt: null,
    closedAt: "2026-08-24T00:00:00.000Z",
    linkedIntentId: null,
  },
];

/** Zero-focus variant for the empty-state test (brief §8 "Empty state"). */
export const emptyFocuses: E05TeamFocusRow[] = [];

/**
 * Five recorded movements covering every required category (brief §9 "Required fixture"):
 * outgoing support, incoming support, incoming development, incoming squad repair/backfill, and
 * one draft (plan-level, not yet tied to a finalized round) entry demonstrating the draft-vs-
 * established distinction. Different source/destination teams, more than one round, at least one
 * with a recorded rationale.
 */
export const movements: E05MovementEntry[] = [
  {
    id: "move-w5-1",
    playerName: "Emma Solberg",
    playerId: "player-w5-emma",
    role: "SUPPORT",
    fromTeamName: team.teamName,
    toTeamName: "Wolves U13",
    roundLabel: "Round 2",
    matchRoundId: "round-w5-2",
    reason: "Wolves U13 were short on defenders for an away trip.",
    isDraft: false,
  },
  {
    id: "move-w5-2",
    playerName: "Noah Berg",
    playerId: "player-w5-noah",
    role: "SUPPORT",
    fromTeamName: "Panthers U12",
    toTeamName: team.teamName,
    roundLabel: "Round 3",
    matchRoundId: "round-w5-3",
    reason: "Lions were short of a specialist left-back for this fixture.",
    isDraft: false,
  },
  {
    id: "move-w5-3",
    playerName: "Aksel Haugen",
    playerId: "player-w5-aksel",
    role: "DEVELOPMENT",
    fromTeamName: "Hawks U11",
    toTeamName: team.teamName,
    roundLabel: "Round 4",
    matchRoundId: "round-w5-4",
    reason: null,
    isDraft: false,
  },
  {
    id: "move-w5-4",
    playerName: "Mia Fredriksen",
    playerId: "player-w5-mia",
    role: "BACKFILL",
    fromTeamName: "Tigers U12",
    toTeamName: team.teamName,
    roundLabel: "Round 5",
    matchRoundId: "round-w5-5",
    reason: "Two late injury withdrawals left the squad below minimum.",
    isDraft: false,
  },
  {
    id: "move-w5-5",
    playerName: "Emma Solberg",
    playerId: "player-w5-emma",
    role: "SUPPORT",
    fromTeamName: team.teamName,
    toTeamName: "Wolves U13",
    roundLabel: "Round 6 (planning)",
    matchRoundId: null,
    reason: "Proposed again while Wolves U13 remain short — not yet finalised.",
    isDraft: true,
  },
];

/** Zero-movement variant for the empty-state test, distinct from "no possible-movement
 * candidates" and "movement data unavailable" (brief §9 "Empty state"). */
export const emptyMovements: E05MovementEntry[] = [];

/**
 * Round-level CORE selection records (E05-R3 remediation) — the real source evidence for each
 * `E05HistoryRound.coreCount` below, mirroring production's own `coreCount` query exactly
 * (`teams/[teamId]/page.tsx:376-383`: distinct `playerId` where `role === "CORE"` and the
 * player's own `coreTeamId` is the selected team). 14 distinct Lions U12 core players; each
 * round records which of them were selected CORE that round — Round 2 is missing one (13),
 * Round 3 a different one (13, demonstrating the count isn't just "always drop the same
 * player"), Round 5 missing two (12). `computeCoreCount()` (`e05-core-selection.ts`) derives the
 * displayed count from these records — never a bare literal with no supporting evidence.
 */
const CORE_PLAYER_IDS = Array.from({ length: 14 }, (_, i) => `player-w5-core-${String(i + 1).padStart(2, "0")}`);

function coreSelectionsForRound(matchRoundId: string, playerIds: string[]): E05RoundCoreSelection[] {
  return playerIds.map((playerId) => ({ playerId, matchRoundId, role: "CORE" as const, playerCoreTeamId: team.teamId }));
}

export const roundCoreSelections: E05RoundCoreSelection[] = [
  ...coreSelectionsForRound("round-w5-1", CORE_PLAYER_IDS), // all 14
  ...coreSelectionsForRound("round-w5-2", CORE_PLAYER_IDS.slice(0, 13)), // 13 — core-14 unavailable
  ...coreSelectionsForRound("round-w5-3", CORE_PLAYER_IDS.slice(1, 14)), // 13 — core-01 unavailable (a different player than Round 2)
  ...coreSelectionsForRound("round-w5-4", CORE_PLAYER_IDS), // all 14
  ...coreSelectionsForRound("round-w5-5", CORE_PLAYER_IDS.slice(0, 12)), // 12 — core-13 and core-14 unavailable
];

/**
 * Five finalized rounds, chronologically ordered, each reconciled 1:1 with a `movements` entry
 * above except Round 1 (deliberately zero movement — brief §10 "one round without recorded
 * movement"). Round 6 (the draft movement) is intentionally absent here: it is not finalized.
 * `coreCount` is derived from `roundCoreSelections` above, never a hardcoded literal.
 */
export const historyRounds: E05HistoryRound[] = [
  {
    matchRoundId: "round-w5-1",
    roundLabel: "Round 1",
    playedAt: "2026-08-25T00:00:00.000Z",
    coreCount: computeCoreCount(roundCoreSelections, "round-w5-1", team.teamId),
    supportSentCount: 0,
    supportReceivedCount: 0,
    squadRepairReceivedCount: 0,
    developmentReceivedCount: 0,
  },
  {
    matchRoundId: "round-w5-2",
    roundLabel: "Round 2",
    playedAt: "2026-09-22T00:00:00.000Z",
    coreCount: computeCoreCount(roundCoreSelections, "round-w5-2", team.teamId),
    supportSentCount: 1,
    supportReceivedCount: 0,
    squadRepairReceivedCount: 0,
    developmentReceivedCount: 0,
  },
  {
    matchRoundId: "round-w5-3",
    roundLabel: "Round 3",
    playedAt: "2026-10-06T00:00:00.000Z",
    coreCount: computeCoreCount(roundCoreSelections, "round-w5-3", team.teamId),
    supportSentCount: 0,
    supportReceivedCount: 1,
    squadRepairReceivedCount: 0,
    developmentReceivedCount: 0,
  },
  {
    matchRoundId: "round-w5-4",
    roundLabel: "Round 4",
    playedAt: "2026-10-20T00:00:00.000Z",
    coreCount: computeCoreCount(roundCoreSelections, "round-w5-4", team.teamId),
    supportSentCount: 0,
    supportReceivedCount: 0,
    squadRepairReceivedCount: 0,
    developmentReceivedCount: 1,
  },
  {
    matchRoundId: "round-w5-5",
    roundLabel: "Round 5",
    playedAt: "2026-11-03T00:00:00.000Z",
    coreCount: computeCoreCount(roundCoreSelections, "round-w5-5", team.teamId),
    supportSentCount: 0,
    supportReceivedCount: 0,
    squadRepairReceivedCount: 1,
    developmentReceivedCount: 0,
  },
];

/** Zero-history variant for the empty-state test (brief §10 "Empty state"). */
export const emptyHistoryRounds: E05HistoryRound[] = [];

const rawRecordsForHash = { now, team, season, focuses, movements, roundCoreSelections, historyRounds };

export const identity: FixtureIdentity = {
  scenarioId: "GATE-E-W5-E05",
  fixtureId: "gate-e-w5-e05-team-detail",
  fixtureVersion: 1,
  fixtureSha256: createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex"),
  sourceClass: "SYNTHETIC_LABELED",
  fixedDateTimeUtc: now.toISOString(),
  viewerTimeZone: "Europe/Oslo",
  locale: "en-GB",
};

export const e05Fixture: E05Fixture = {
  identity,
  team,
  season,
  focuses,
  movements,
  historyRounds,
  summaryPatterns: e05SummaryPatterns,
};

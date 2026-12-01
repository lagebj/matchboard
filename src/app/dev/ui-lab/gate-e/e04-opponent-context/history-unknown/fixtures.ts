import { createHash } from "node:crypto";
import type { FixtureIdentity } from "@/app/dev/ui-lab/gate-a/shared/fixture-identity";
import { buildOpponentMemoryViewModel } from "@/lib/matches/match-insights/opponent-memory-view-model";
import type { OpponentPreparationContext } from "@/lib/matches/match-insights/types";
import type { OpponentHistoryData } from "@/lib/audit/opponent-history";
import { EMPTY_OPPONENT_CONTEXT } from "../shared/e04-fixture-builders";
import type { E04Fixture } from "../shared/e04-fixture-types";

/**
 * Gate E W4 register E04 — child candidate `GATE-E-W4-E04-UNKNOWN`. A canonical opponent
 * ("Brattholmen UIL") with a real, linked identity and zero qualifying previous encounters —
 * the primary required negative state (§8: "A linked opponent can have a valid identity and no
 * encounters"). No result, pattern, or confidence label is invented anywhere below; every
 * collection is a genuine empty array, matching exactly what `buildOpponentContext()` itself
 * returns when its own `matches.length === 0` (`{ ...EMPTY_CONTEXT, opponentTeamId }`) and what
 * `getOpponentHistory()` returns for a resolved `opponentTeam` with no matches.
 *
 * The distinct **unlinked** opponent profile (no canonical identity at all — `opponentTeamId:
 * null`) is exported separately below as a fixture-only variant for
 * `__tests__/fixture-integrity.test.ts`, per §8's "prefer testing this as a fixture variant" —
 * it is not a third rendered route/official register row.
 */

const ORG_SLUG = "gate-e-w4-opp";
const TEAM_NAME = "Nordstrand IL";
const OPPONENT_DISPLAY_NAME = "Brattholmen UIL";
const OPPONENT_TEAM_ID = "opp-brattholmen-uil";

export const now = new Date("2027-03-20T07:00:00.000Z"); // 08:00 Europe/Oslo (CET, pre-DST) — same reference instant as the KNOWN candidate.

export const upcomingMatch = {
  id: "match-gate-e-w4-e04-upcoming-unknown",
  kickoffAt: new Date("2027-03-27T17:00:00.000Z"), // 18:00 Europe/Oslo (CET, pre-DST)
  isHome: false,
  lifecycleStatus: "planning_open" as const,
};

export const opponentContext: OpponentPreparationContext = {
  ...EMPTY_OPPONENT_CONTEXT,
  opponentTeamId: OPPONENT_TEAM_ID,
};

export const opponentHistory: OpponentHistoryData = {
  opponentTeamId: OPPONENT_TEAM_ID,
  opponentDisplayName: OPPONENT_DISPLAY_NAME,
  matches: [],
  totalPlayed: 0,
  totalWon: 0,
  totalDrawn: 0,
  totalLost: 0,
  goalsFor: 0,
  goalsAgainst: 0,
};

export const opponentMemory = buildOpponentMemoryViewModel(opponentContext);

/** Fixture-only variant (not rendered by any route): an opponent with no canonical profile link
 * at all. `opponentTeamId: null` is exactly what `buildOpponentContext()` is called with for a
 * match that has never been linked to a canonical `OpponentTeam`, and `getOpponentHistory()`
 * returns `null` (not an empty history) when no `OpponentTeam` row resolves. */
export const unlinkedOpponentContext: OpponentPreparationContext = { ...EMPTY_OPPONENT_CONTEXT };
export const unlinkedOpponentHistory: OpponentHistoryData | null = null;

export const rawRecordsForHash = {
  scenario: "GATE-E-W4-E04-UNKNOWN",
  now,
  upcomingMatch,
  opponentTeamId: OPPONENT_TEAM_ID,
  opponentDisplayName: OPPONENT_DISPLAY_NAME,
};

export const identity: FixtureIdentity = {
  scenarioId: "GATE-E-W4-E04-UNKNOWN",
  fixtureId: "gate-e-w4-e04-unknown",
  fixtureVersion: 1,
  fixtureSha256: createHash("sha256").update(JSON.stringify(rawRecordsForHash)).digest("hex"),
  sourceClass: "SYNTHETIC_LABELED",
  fixedDateTimeUtc: now.toISOString(),
  viewerTimeZone: "Europe/Oslo",
  locale: "en-GB",
};

export const fixture: E04Fixture = {
  identity,
  now,
  orgSlug: ORG_SLUG,
  teamName: TEAM_NAME,
  opponentDisplayName: OPPONENT_DISPLAY_NAME,
  upcomingMatch,
  opponentTeamId: OPPONENT_TEAM_ID,
  opponentContext,
  opponentHistory,
  rawEncounters: [],
};

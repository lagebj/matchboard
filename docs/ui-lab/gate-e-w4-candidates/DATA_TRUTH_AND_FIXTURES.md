# Gate E W4 — Data Truth and Fixtures (E04)

## Why the fixture is hand-built, not a live call

`buildOpponentContext()` and `getOpponentHistory()` are both `"server-only"` and query `db`
directly — they cannot run against static UI Lab fixture data. Both candidates therefore build the
exact typed output literal each function would return (`OpponentPreparationContext`,
`OpponentHistoryData`), from one shared `E04RawEncounter[]` raw-fact array
(`shared/e04-fixture-types.ts`, `shared/e04-fixture-builders.ts`). `buildOpponentMemoryViewModel()`
IS pure and DB-free, so it is called directly on the hand-built `OpponentPreparationContext` in
both fixtures — never re-implemented.

`shared/e04-fixture-builders.ts`'s `buildOpponentHistory()` reproduces `getOpponentHistory()`'s own
field derivation exactly, reusing the one real pure function both modules would otherwise
duplicate: `computeMatchOutcome()` (`src/lib/opponents/match-outcome.ts`). It is not a second
implementation of business logic; it is the same aggregation `getOpponentHistory()` performs,
applied to fixture-shaped input instead of a Prisma query result.

## The KNOWN fixture's raw facts (`history-known/fixtures.ts`)

7 encounters, chronological:

| matchId suffix | Date | H/A | Result (our team) | Cancelled | Observation (phase: polarity) |
|---|---|---|---|---|---|
| `2024-09` | 2024-09-14 | HOME | **unrecorded** (no report) | no | — |
| `2025-04` | 2025-04-06 | AWAY | **cancelled** | yes | — |
| `2025-10` | 2025-10-19 | HOME | Won 4–1 | no | SET_PLAYS: NEUTRAL |
| `2026-03` | 2026-03-01 | AWAY | Drew 2–2 | no | PRESSING: NEUTRAL |
| `2026-05` | 2026-05-24 | HOME | Lost 0–2 | no | — |
| `2026-08` | 2026-08-16 | AWAY | Drew 1–1 | no | PRESSING: PROBLEM, CHANCE_CREATION: WORKING |
| `2026-11` | 2026-11-08 | HOME | Won 3–1 | no | PRESSING: PROBLEM, CHANCE_CREATION: PROBLEM |

The two most recent per-match observation rows (`2026-08`, `2026-11`) each carry two independent
phase signals — modelled as a second explicit `chanceCreationByMatchId` map in `fixtures.ts`, not a
widened `E04RawEncounter.observation` array, because every other encounter here genuinely has
exactly zero or one observation and production's own `OpponentEncounterObservation` is one row per
match (`CURRENT_STATE_AUDIT.md` §B) — a real match can still carry independent `playingStyleTags`/
free text covering more than one phase within that one row; this fixture keeps the two phase
signals explicit rather than collapsing them into one combined polarity.

`now` = `2027-03-20T07:00:00.000Z` (08:00 Europe/Oslo, CET — before 2027's DST transition).
`upcomingMatch.kickoffAt` = `2027-03-27T17:00:00.000Z` (18:00 Europe/Oslo). No `Date.now()`
anywhere in either fixture file.

### Cap behaviour (the real `MAX_PREVIOUS_ENCOUNTERS = 5`)

`opponentContext.previousEncounters` is the 5 most recent by date (`2025-10` → `2026-11`) —
independently reconstructed and compared in `__tests__/fixture-integrity.test.ts` test 7. The two
oldest (`2024-09`, `2025-04`) never reach the compact memory at all; they exist only in
`opponentHistory.matches` (uncapped), which is exactly how production's own two functions differ.

### Why no encounter uses the `?? 0` fallback (BLK-E04-01)

Every encounter inside the 5-match cap is given an explicit, non-null `sportingGoalsFor`/
`sportingGoalsAgainst` pair in the raw fixture. `buildCappedPreviousEncounters()` still writes
`e.sportingGoalsFor ?? 0` (reproducing the real fallback expression verbatim, for honesty about
what the production code actually does), but since every capped encounter supplies a real pair,
the fallback path is provably never exercised for this candidate — verified directly in
`fixture-integrity.test.ts` ("the compact memory's goalsFor/goalsAgainst always come from real
sporting evidence, never the `?? 0` fallback").

### Pattern classification — independently re-verified, not trusted from the literal

`opponentPatterns` is a literal array in `fixtures.ts`, but every field
(`consistency`/`recency`/`encounterCount`/`observedInMatchIds`) is re-derived from the raw
per-encounter observation facts by `fixture-integrity.test.ts`'s `independentClassify()` helper,
which reimplements the documented rule from `opponent-context.ts`'s own doc comments (CONSISTENT
when the dominant polarity reaches ≥2 encounters and ≥60% of encounters with evidence for that
phase; RECENT when the newest contributing encounter is the single most recent overall encounter)
— not by importing or re-exporting the module-private `classifyConsistency()`/`classifyRecency()`
functions, which are not exported.

- **PRESSING**: PROBLEM × 2 (`2026-11`, `2026-08`) + NEUTRAL × 1 (`2026-03`) → 3 encounters with
  evidence, dominant count 2/3 ≈ 0.667 ≥ 0.6 → **CONSISTENT**; newest contributing encounter is
  the single most recent overall → **RECENT**.
- **CHANCE_CREATION**: WORKING (`2026-08`) + PROBLEM (`2026-11`) → 2 encounters, dominant count
  1/2 = 0.5 < 0.6 → **MIXED**; newest contributing encounter (`2026-11`) IS the most recent overall
  → **RECENT**.
- **SET_PLAYS**: one NEUTRAL observation (`2025-10`) → **SINGLE_OBSERVATION** → excluded from
  `buildOpponentMemoryViewModel()`'s compact memory (requirement #10); still visible, individually,
  in the Opponent Detail chronology.

### Aggregate W/D/L (`opponentHistory`, uncapped, 7 encounters)

2W (`2025-10`, `2026-11`) – 2D (`2026-03`, `2026-08`) – 1L (`2026-05`) = 5 played; 10 goals for, 7
against. The cancelled (`2025-04`) and unrecorded (`2024-09`) encounters contribute to neither —
independently reconstructed and compared in `fixture-integrity.test.ts`.

## The UNKNOWN fixture's raw facts (`history-unknown/fixtures.ts`)

Opponent "Brattholmen UIL" (`opp-brattholmen-uil`), own team "Nordstrand IL" (same team as KNOWN,
same `now`/upcoming-kickoff reference instants for a coherent fixture family), zero encounters.
`opponentContext`/`opponentHistory` are built directly from `EMPTY_OPPONENT_CONTEXT` and the exact
empty shape `getOpponentHistory()` returns for a resolved opponent with no matches — not a
hand-rolled "empty-looking" object.

A separate, **fixture-only, unrendered** variant proves the unlinked-opponent negative state is a
genuinely distinct domain input (`opponentTeamId: null`, `opponentHistory: null`, matching
`buildOpponentContext()`'s own null-identity short-circuit and `getOpponentHistory()`'s own
not-found return) while still producing the identical honest `{ hasHistory: false, ... }` memory
`buildOpponentMemoryViewModel()` would compute for either input — asserted directly in
`fixture-integrity.test.ts`, not merely claimed in prose.

## Source classification

Both fixtures are `SYNTHETIC_LABELED` (`FixtureIdentity.sourceClass`) — entirely typed, in-memory
data; no real organisation, team, player, or opponent record. `fixtureSha256` is computed by
`createHash("sha256").update(JSON.stringify(rawRecordsForHash))` at module load and independently
recomputed (via the identical expression) by `fixture-integrity.test.ts` as a drift guard; the
domain-correctness assertions above (pattern classification, W/D/L aggregation) are the actual
independent verification, not the hash check.

# Gate E W5 — Data Truth and Fixtures (E05)

## Provenance

Single shared fixture family at `src/app/dev/ui-lab/gate-e/e05-team-detail/shared/
e05-fixture-data.ts`. `sourceClass: "SYNTHETIC_LABELED"`, `fixedDateTimeUtc:
"2026-11-15T08:00:00.000Z"` (09:00 Europe/Oslo), `locale: "en-GB"`. `fixtureSha256` is a real
`sha256` of `{ now, team, season, focuses, movements, roundCoreSelections, historyRounds }`,
independently recomputed (not trusted from the literal) by
`__tests__/e05-fixture-integrity.test.ts`. No `Date.now()` anywhere in the fixture or the
rendering path — including `E05FocusPanel`'s own lifecycle timestamps, which advance a
deterministic fixture-local clock seeded from `identity.fixedDateTimeUtc` (E05-R2 remediation;
see "Focus lifecycle fixture" below).

## Data contracts reused, not reinvented

- `TeamFocusRow` mirrors `TeamFocusPanel`'s own client-facing shape
  (`src/components/team/team-focus-panel.tsx:18-27`), itself derived from
  `src/lib/coaching/team-focus.ts`.
- `E05MovementEntry` mirrors production's `MovementEntry`
  (`src/components/team/team-detail.tsx:58-69`) field-for-field, including the absence of a
  `direction` field — direction is derived, not stored (`e05-movement-direction.ts`).
- `E05HistoryRound` mirrors production's `HistoryRound` (`team-detail.tsx:71-79`) field-for-field,
  plus one fixture-only addition, `playedAt` (production orders by `createdAt desc`, not a stored
  match date — this fixture needed a real chronological field to assert "chronologically ordered
  dates" honestly, per brief §10). `coreCount` is **derived**, not a literal — see "History
  coreCount provenance" below (E05-R3 remediation).
- **Season-pattern presentation (E05-R1 remediation).** An earlier version of this fixture
  hand-authored two `TeamSeasonPattern` records with manually assigned `evidenceStrength`/
  `trajectory`/`sample`/`sourceRefs` — values that did not actually agree with the canonical
  classifier (`classifyThemeConfidence()`: <2 distinct matches INSUFFICIENT, 2-3 EMERGING, >=4
  ESTABLISHED, `qualitative-patterns.ts:20-28`) and used round identifiers instead of the real
  `qualitative-evidence:{id}` convention. This fixture now builds 6 real `TeamThemeObservation`
  rows across 8 distinct matches (`e05-pattern-fixture.ts`) and runs them through the real,
  unmodified `buildTacticalThemePatterns()` — unlike `build-profile.ts`,
  `qualitative-patterns.ts`/`trajectory.ts` have **no** `"server-only"` import in their chain, so
  the real builder runs directly here, in page-reachable code, not only in a node-only test:
  - 2 of the earlier 4 matches and all 4 of the recent (last-4) matches carry a PRESSING/WORKING
    observation → 6 distinct matches total → `classifyThemeConfidence(6)` = **ESTABLISHED**
    (genuinely stronger evidence than the previous hand-assigned `EMERGING` — the classifier was
    never altered to preserve the original narrative).
  - Earlier-window rate 2/4 = 0.5, recent-window rate 4/4 = 1.0; both clear
    `isMaterialRateDifference()`'s gate (both windows' events ≥2, absolute diff ≥0.5, relative
    diff ≥0.5) → `classifyThemeTrajectory()` = **STRENGTHENING**.
  - `presentPattern()` is still the only thing that turns the result into coach-readable text —
    never a hand-authored `PatternViewModel` literal.

  The match-rhythm pattern the previous version also hand-authored is **dropped**, not
  reconstructed from `buildMatchRhythmPatterns()`. That builder is independently confirmed
  tractable (its own test file has a reusable `standardPhaseWindows()`/`sample()` helper pair),
  but correctly avoiding incidental cross-contamination with the other match-rhythm candidate
  slots this wave did not otherwise need to touch (opening/restart/closing windows, first-goal
  direction) was judged disproportionate to E05's actual composition objective — per the
  remediation brief's own instruction: "one genuinely supported pattern is better than two
  manufactured evidence claims." `rankPatterns()`/`selectTopPatternKeys()`
  (`@/lib/team-season-profile/build-profile`) remain unused from page-reachable code for the same
  `"server-only"` reason as before (that module transitively imports `@/lib/ai/fingerprints`) —
  `__tests__/e05-fixture-integrity.test.ts` still imports those two real functions directly in a
  plain node-environment test (the repository's established `vi.mock("server-only", () => ({}))`
  convention) and asserts the fixture's single-pattern order is identical to their real output.

## History coreCount provenance (E05-R3 remediation)

Previously, `coreCount` was a bare literal per round with no supporting fixture record.
`roundCoreSelections` (`e05-fixture-data.ts`) now records which of 14 distinct Lions U12 core
players were selected `CORE` in each round, and `computeCoreCount()`
(`e05-core-selection.ts`) derives the displayed count from those records by mirroring production's
own query exactly (`teams/[teamId]/page.tsx:376-383`: distinct `playerId` where `role === "CORE"`
and `player.coreTeamId` is the selected team). Round 2 is missing one player (13), Round 3 a
*different* player (13), Round 5 missing two (12) — demonstrating the count genuinely varies by
round rather than being copied. `__tests__/e05-fixture-integrity.test.ts` independently
recomputes every round's count from the raw selection records using its own plain Set logic
(never calling `computeCoreCount()` itself) to avoid a circular check.

## Reconciliation table (Movement ↔ History)

| Round | Finalised? | Movement | Direction (for Lions U12) | History counts |
|---|---|---|---|---|
| Round 1 | Yes | none | — | `coreCount: 14`, all movement counts 0 |
| Round 2 | Yes | Emma Solberg, SUPPORT, Lions → Wolves U13 | OUTGOING | `supportSentCount: 1` |
| Round 3 | Yes | Noah Berg, SUPPORT, Panthers U12 → Lions | INCOMING | `supportReceivedCount: 1` |
| Round 4 | Yes | Aksel Haugen, DEVELOPMENT, Hawks U11 → Lions | INCOMING | `developmentReceivedCount: 1` |
| Round 5 | Yes | Mia Fredriksen, BACKFILL, Tigers U12 → Lions | INCOMING | `squadRepairReceivedCount: 1` |
| Round 6 (planning) | **No** (draft, `matchRoundId: null`) | Emma Solberg, SUPPORT, Lions → Wolves U13 (again) | OUTGOING | not in `historyRounds` — not finalized |

Every row above is asserted by `__tests__/e05-fixture-integrity.test.ts`
("E05 history fixture reconciles with the movement fixture"), independently recomputed from the
raw `movements`/`historyRounds` arrays — never read back from a shared derived value. The draft
entry's absence from `historyRounds` is asserted explicitly, closing the exact failure mode the
brief warns against (§10: "if Movement displays a player received in Round 4, History must not
show that same event as outgoing").

## Focus lifecycle fixture

| Focus | Status | Started | Completed/Closed | Context |
|---|---|---|---|---|
| "Build out from the back under press" | ACTIVE | 2026-10-20 | — | long (the brief's required longer context) |
| "First-touch control in tight channels" | ACTIVE | 2026-11-03 | — | none (the brief's required no-context case) |
| "Set-piece marking assignments" | COMPLETED | 2026-09-01 | 2026-09-29 | medium |
| "High press trigger timing" | CLOSED | 2026-08-10 | 2026-08-24 | short |

Two active, one completed, one closed — matching brief §8's exact minimum fixture, with distinct
dates and three different context lengths (including the required no-context case). The 3-active
cap (`MAX_ACTIVE_PER_TEAM`, `src/lib/coaching/team-focus.ts:45`) is enforced on **both** creation
and reopening (E05-R2 remediation — `handleReopen()` previously had no cap check at all,
mirroring production's own `reopenTeamFocus()` cap enforcement at
`team-focus.ts:212-218`), exercised by dedicated "Add focus" and "reopening respects the
active-focus cap" tests. Every lifecycle timestamp (`startedAt`/`completedAt`/`closedAt` set by
a local action) advances a deterministic fixture-local clock seeded from the fixture's own
`identity.fixedDateTimeUtc`, never `new Date()`/`Date.now()` — repeated runs and screenshots
produce identical timestamps.

## Empty-state variants (component/unit tests only, not separate routes)

`emptyFocuses`, `emptyMovements`, `emptyHistoryRounds` (all `[]`) are exported from
`e05-fixture-data.ts` and exercised directly by `__tests__/e05-focus-panel.test.tsx` and the
`E05MovementList`/`E05HistoryList` "no X recorded" empty-state branches — per brief §8/§9/§10,
these are fixture variants of the same three candidates, not a fourth official candidate.

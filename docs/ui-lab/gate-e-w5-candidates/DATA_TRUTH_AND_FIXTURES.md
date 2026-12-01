# Gate E W5 — Data Truth and Fixtures (E05)

## Provenance

Single shared fixture family at `src/app/dev/ui-lab/gate-e/e05-team-detail/shared/
e05-fixture-data.ts`. `sourceClass: "SYNTHETIC_LABELED"`, `fixedDateTimeUtc:
"2026-11-15T08:00:00.000Z"` (09:00 Europe/Oslo), `locale: "en-GB"`. `fixtureSha256` is a real
`sha256` of `{ now, team, season, focuses, movements, historyRounds }`, independently recomputed
(not trusted from the literal) by `__tests__/e05-fixture-integrity.test.ts`. No `Date.now()`
anywhere in the fixture or the rendering path.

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
  dates" honestly, per brief §10).
- Season-pattern presentation reuses the real `presentPattern()`
  (`@/lib/team-season-profile/presentation`) applied to two hand-built but schema-accurate
  `TeamSeasonPattern` records. `rankPatterns()`/`selectTopPatternKeys()`
  (`@/lib/team-season-profile/build-profile`) are **not called from any page-reachable module** —
  that module transitively imports `@/lib/ai/fingerprints`, which does `import "server-only"`.
  `server-only` throws unconditionally outside Next's own `react-server` module-resolution
  condition (confirmed: it throws under jsdom **and** under plain Node — it is not a
  jsdom-specific check), so no module reachable from a client-rendered page can import it.
  `e05-pattern-fixture.ts` therefore pre-orders its two patterns to match what
  `rankPatterns()`/`selectTopPatternKeys(..., 3, true)` would produce — and
  `__tests__/e05-fixture-integrity.test.ts` imports those two real functions directly (safe in a
  plain node-environment test file, with the repository's own established
  `vi.mock("server-only", () => ({}))` convention — see
  `src/lib/team-season-profile/__tests__/build-profile.test.ts`) and asserts the fixture's order
  is identical to their real output. This is the same "independently re-verified rather than
  trusted from the literal" idiom E02–E04 already used for their own server-only-adjacent domain
  functions.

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
cap (`MAX_ACTIVE_PER_TEAM`, `src/lib/coaching/team-focus.ts:42`) is respected and separately
exercised by `E05FocusPanel`'s own "Add focus" cap test.

## Empty-state variants (component/unit tests only, not separate routes)

`emptyFocuses`, `emptyMovements`, `emptyHistoryRounds` (all `[]`) are exported from
`e05-fixture-data.ts` and exercised directly by `__tests__/e05-focus-panel.test.tsx` and the
`E05MovementList`/`E05HistoryList` "no X recorded" empty-state branches — per brief §8/§9/§10,
these are fixture variants of the same three candidates, not a fourth official candidate.

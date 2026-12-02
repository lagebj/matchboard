# Gate E W6 (E06) — data truth and fixtures

Fixture module: `src/app/dev/ui-lab/gate-e/e06-administration/shared/e06-fixture-data.ts`.
Fixture identity: `fixtureId: "gate-e-w6-e06-administration"`, `fixtureVersion: 1`,
`sourceClass: "SYNTHETIC_LABELED"`, fixed reference time `2026-11-30T08:00:00.000Z` (09:00
Europe/Oslo), locale `nb-NO`. `fixtureSha256` is computed from every raw record that materially
affects any rendered or validated state across all four candidates, including the edge-state rule
variants (`invalidNumericRules`, `warningBothRules`, etc.) and the empty-paths variant —
independently recomputed in `__tests__/e06-fixture-data.test.ts` from the same raw records,
never copied back as the expectation (the E05 lesson this wave was told to avoid repeating).

## Organisation

Lindvoll IF (`org-gate-e-w6-lindvoll`), not suspended.

## Members (four organisation memberships)

| Membership | Name | Org role |
|---|---|---|
| `mem-w6-owner` | Kari Haugen | OWNER |
| `mem-w6-coach-1` | Jonas Berg | COACH |
| `mem-w6-coach-2` | Henrik Olsen | COACH |
| `mem-w6-viewer-1` | Mette Dahl | VIEWER |

## Groups and teams

| Group | Type | Cohort | Teams |
|---|---|---|---|
| U12 Group (`group-w6-u12`) | AGE_GROUP | 2015 | Lindvoll U12 Lions, Lindvoll U12 Wolves |
| U14 Group (`group-w6-u14`) | AGE_GROUP | 2013 | Lindvoll U14 Hawks |

## Group access

| Group | Member | Role |
|---|---|---|
| U12 Group | Jonas Berg | GROUP_COACH |
| U14 Group | Jonas Berg | GROUP_COACH |
| U14 Group | Henrik Olsen | GROUP_COACH |
| U14 Group | Mette Dahl | GROUP_VIEWER |

**Reconciliation**: U12 Group's available-to-add pool is Henrik Olsen (COACH) and Mette Dahl
(VIEWER) — verified by test to be non-empty. U14 Group has *every* COACH/VIEWER membership
already present — verified by test to be exactly empty, the brief's required "no available new
members" state. Both facts are derived from the same `members`/`groupAccess` arrays the UI reads,
not asserted independently.

## Rules

`rules-w6-1`, "Lindvoll IF ruleset", version 4, `minDaysBetweenAnyMatches: 3`,
`warningThreshold: 3` — the real canonical defaults (`src/lib/rules/get-rules.ts`'s
`defaultRuleConfigData`), with version bumped to represent a ruleset that has already been saved
a few times. Verified valid (zero errors, zero warnings) under the real `validateRuleConfig()`.

Edge variants (each isolates one or two fields, never invents a new validation rule):
`invalidNegativeSpacingRules`, `invalidNegativeThresholdRules`, `invalidNumericRules` (both
negative at once — used by RULES-EDGE scenario A), `warningHighSpacingRules`,
`warningZeroThresholdRules`, `warningBothRules` (both concerning at once — scenario B).

## Rotation paths

| Path | From → To | Role | Purpose |
|---|---|---|---|
| `path-w6-1` | Lindvoll U12 Wolves → Lindvoll U12 Lions | SUPPORT | Cover Lions matchday squad when short |
| `path-w6-2` | Lindvoll U12 Lions → Lindvoll U14 Hawks | DEVELOPMENT | Develop promising U12 players against U14 Hawks |

Both reference existing, distinct teams (verified by test). RULES-EDGE scenario C's duplicate
check reuses `path-w6-1`'s exact triple. `emptyRotationPaths` (`[]`) backs scenario D — no
relationship was invented to populate a graph.

## Data relationship verification (in `e06-fixture-data.test.ts`)

- Every member id is unique.
- Every group-access entry references a known group and a known member.
- Every rotation path references two existing, distinct teams.
- U14 Group's available-members set is genuinely empty; U12 Group's is genuinely non-empty.
- The canonical rules fixture is valid under `validateRuleConfig()`; the invalid/warning variants
  produce exactly the expected codes.
- The real GET export envelope shape fails the real `validateImportedRuleConfig()`; the flattened
  shape passes — the production contract mismatch, proven against real validator code, not
  asserted in prose alone.

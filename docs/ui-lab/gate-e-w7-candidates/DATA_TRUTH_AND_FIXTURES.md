# Gate E W7 (E08) — Data truth and fixtures

Fixture family `gate-e-w7-e08-structured-squad-proposal` v1, fixed reference time
`2026-11-30T10:00:00.000Z`, locale `en-GB`, viewer timezone `Europe/Oslo`, `sourceClass:
SYNTHETIC_LABELED`. Source: `src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-data.ts`.

## Organisation and teams

- Organisation: "Nordlia IF" (fictional).
- League teams: "Nordlia IF 1" (`T1`, most players' core team) and "Nordlia IF 2" (`T2`, this
  fixture's target team).
- Event: "Høstcup", Event squad "Høstcup A" (`ES1`).
- Base matches: `M01` (League, "Nordlia IF 2 vs Åsveien BK — Round 11"), `M02` (League sibling
  match in the same round, used only as a same-round-conflict reference), `M03` (Event,
  "Høstcup A vs Lillomarka FK — Semi-final").

## Formation geometry

One shared 7-a-side formation, "2-3-1 (7-a-side)": GK `(2,5)`, RB `(4,4)`, CB `(2,4)`, CM `(2,2)`,
LW `(0,0)`, ST/CF `(2,0)`, RW `(4,0)` — every cell read directly from `GRID_TABLE`
(`src/domain/positions/grid.ts`), never invented. `NO_EXACT_CONTEXT_SLOTS` is the same seven slots
with every `roleType` set to `FREE` — a genuine absence of exact geometry, used only by the
`no-formation-context` invalid scenario.

## Squad (`P01`–`P16`)

| Ref | Name | Primary | Secondary | Best side | Core team | Event membership | Purpose |
|---|---|---|---|---|---|---|---|
| P01 | Ida Fossum | GK | — | — | T2 | SQUAD | Protected goalkeeper |
| P02 | Mina Skjelbred | CB | — | — | T2 | SQUAD | CB specialist (Event valid proposal) |
| P03 | Tobias Lindgren | RB | — | RIGHT | T2 | SQUAD | Protected right-back |
| P04 | Nora Haugen | CM | — | — | T2 | SQUAD | CM specialist |
| P05 | Oskar Dahl | W | — | RIGHT | T1 (SUPPORT path) | HELPER | Unsided winger, side-modifier exercise |
| P06 | Elise Vangen | LW | — | — | T1 (SUPPORT path) | SQUAD | Natural left winger |
| P07 | Kristian Moe | RW | — | — | T2 | SQUAD | Natural right winger |
| P08 | Amalie Rud | ST | — | — | T2 | SQUAD | Striker specialist |
| P09 | Sander Bakke | ST | RW | — | T1 (DEVELOPMENT path) | HELPER | Emergency-winger-via-secondary example |
| P10 | Jonas Lie | CM | — | — | T2 | SQUAD | CM-only — no automatic winger eligibility |
| P11 | Hedda Strand | LIBERO | — | — | T2 | SQUAD | Unsupported/unknown declared position |
| P12 | Theodor Berg | CB | CM | — | T2 | SQUAD | Versatile, protected in E08-EXISTING |
| P13 | Guest — Markus | — | — | — | — | SQUAD | Guest player, no declared position |
| P14 | Frida Eide | RW | — | — | T2 | SQUAD | Unavailable for this match |
| P15 | Emil Rønning | CM | — | — | T1, **non-rotatable** | NONE | No valid eligibility path (both contexts) |
| P16 | Vilde Nystad | CM | — | — | T2 | SQUAD | Same-round conflict (League) |

Rotation paths (League): `T1 → T2 SUPPORT` and `T1 → T2 DEVELOPMENT`, both active. Same-round
conflict: `P16` is already committed to `M02`.

No suitability tier is ever declared as a fixture fact — every tier shown in the UI is computed
live by `classifyExactSuitability()` from these raw declared positions.

## Fixture integrity

`computeFixtureFingerprint()` (`e08-validation.ts`, `v2:` prefix as of PR #867 remediation E08-R5)
hashes every material fact: match identity, context, team, **target team** (`targetTeamRef` —
previously omitted, distinct from `teamRef`), editability, every slot's id/roleType/grid, every
participant's declared positions/best side/availability/core team/non-rotatable flag/**kind**/
**Event membership** (the last two previously omitted), every existing assignment (including the
new `positionalOverrideConfirmed` flag), every rotation path, and every same-round conflict.
`e08-validation.test.ts`'s "E08-R5" describe block proves fourteen distinct material changes each
independently flip the hash (plus that reordering logically-equivalent records does not). Every
proposal's `inputFingerprint` is computed from the live match object at fixture-build time
(`buildProposal()`), never hand-typed, so a valid scenario's proposal is always internally
consistent by construction; the `STALE` tests deliberately override or go stale by construction.

`fixtureSha256` (`e08-fixture-data.ts`) hashes the fixture's complete provenance (PR #867
remediation, E08-R6): every exported constant above, PLUS the full `match`/`proposal` content
(minus each proposal's own *derived* `inputFingerprint`, which would make the hash circular) of
both valid proposals, all ten invalid scenarios, and both League/Event existing-squad scenarios —
not, as before, only the ten invalid scenarios' id strings. `e08-fixture-data.test.ts` rebuilds this
structure independently of the exported `rawRecordsForHash` object and proves six distinct mutations
each change the hash.

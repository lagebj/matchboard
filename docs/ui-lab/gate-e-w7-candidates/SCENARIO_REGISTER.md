# Gate E W7 (E08) — Scenario register

Fixture family: `gate-e-w7-e08-structured-squad-proposal`, version 1. Fictional organisation
"Nordlia IF", Event "Høstcup", 16 ephemeral players (`P01`–`P16`), one 7-slot formation shared by
both contexts. See `DATA_TRUTH_AND_FIXTURES.md` for the full roster and `src/app/dev/ui-lab/gate-e/
e08-squad-proposal/shared/e08-fixture-data.ts` for source.

| Scenario ID | Route | Context coverage | What it proves |
|---|---|---|---|
| `GATE-E-W7-E08-VALID` | `/valid` | League (default) + Event via a live context switch | A fully eligible, fully covered proposal resolves `VALID_ALTERNATIVE` with every slot filled by an automatically eligible player; the Apply control stays disabled. |
| `GATE-E-W7-E08-INVALID` | `/invalid` | League (all ten cases; see note below) | All ten required invalid facts (section 9), each isolated as its own selectable scenario against the same base match. |
| `GATE-E-W7-E08-EXISTING` | `/existing` | League (default) + Event via a live context switch | An existing, partially protected plan is preserved exactly; one alternative extends it validly, another is rejected for targeting a protected assignment. |
| `GATE-E-W7-E08-PROVIDER-FAILURE` | `/provider-failure` | League (default) + Event via a live context switch | Five distinct provider-failure states, never fabricating advice; deterministic planning facts remain visible throughout. |

## Why `INVALID` is League-only

All ten invalid cases are drawn from the shared League base match (`M01`) rather than split across
both contexts. Event and League eligibility are already independently exercised — Event context
appears in `VALID`, `EXISTING`, and `PROVIDER-FAILURE`, and `P15`'s Event-vs-League eligibility
divergence is covered directly in `e08-validation.test.ts`'s "Event and League produce different
eligibility outcomes for the same player" test. Duplicating all ten invalid cases a second time for
Event would not exercise any additional validator logic — eligibility is the only context-specific
branch in the pipeline (section 9's ten cases cover structure, eligibility, suitability, coverage,
and protection, not a second independent eligibility engine) — so it was not done, consistent with
section 8's "do not render ten full independent page layouts" instruction.

## Required football examples (section 6) — where each is proven

| Example | Where |
|---|---|
| Unsided winger with a known side preference evaluated for the requested slot | `P05` (declared `W`, `bestSide: RIGHT`) in the roster; exercised by the matching matrix tests. |
| `CM`-only suitability never becomes automatic winger eligibility | `P10`; `e08-validation.test.ts` "CM-only suitability never becomes automatic winger eligibility" + `below-threshold-winger` invalid scenario. |
| A striker/full-back can be a stronger emergency winger than a central midfielder | `P09` (`ST` primary, `RW` secondary) vs. `P10` (`CM` only) — both proposed in different scenarios; the matrix, not framing, decides. |
| A secondary winger declaration can be preferable to one derived indirectly | `P09`'s secondary `RW` declaration vs. `P10`'s absent wing declaration. |
| Unknown/unsupported position creates no automatic eligibility | `P11` (`"LIBERO"`); `e08-validation.test.ts` "an unsupported/unknown declared position never becomes automatically eligible for any exact slot" (all six target roles). |
| An available player can still be unsuitable for the exact required slot | `P10` proposed for `RW` in `below-threshold-winger`. |
| An eligible player can remain unassigned when simultaneous coverage requires another allocation | `benchedProposedPlayerRefs` / `PROPOSED_PLAYER_NOT_ASSIGNED` warning path. |

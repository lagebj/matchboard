# Gate E W6 (E06) — conflict and blocker register

## BLK-E06-01 — Rules import/export root-field contract mismatch (production defect, disclosed, not fixed)

**Finding**: `GET /api/rules` exports `{ exportedAt, version, rules: { name,
minDaysBetweenAnyMatches, warningThreshold, ... } }`. `POST /api/rules` passes the submitted root
object directly into `validateImportedRuleConfig()`, which requires `name`,
`minDaysBetweenAnyMatches`, and `warningThreshold` at the root. A file exported by production's
own Export button therefore fails production's own Import validation.

**Confirmed by**: direct reading of `src/app/api/rules/route.ts` and
`src/lib/rules/validate-rules.ts`, and a unit test
(`src/app/dev/ui-lab/gate-e/e06-administration/__tests__/e06-fixture-data.test.ts`, "the real
exported envelope shape fails validateImportedRuleConfig() at the root") that feeds the real
export shape into the real, unmodified validator and asserts the failure.

**Classification** (per `docs/agents/issue-and-arr-workflow.md`'s three-way test): no competing
implementation is involved — one contract is simply broken. → **GitHub issue**, not an ARR.

**Searched first**: no existing ARR under `docs/arr/` and no existing test referencing
`exportRuleConfig`/`validateImportedRuleConfig`/`api/rules` before this change (checked via
`grep -rl` across `docs/arr/` and `src/**/*.test.ts`); `gh issue list --search` for "rules
import export" / "api/rules" returned no matches. Not a duplicate.

**Filed**: [#865](https://github.com/lagebj/matchboard/issues/865) — "Rules export/import round
trip fails: POST /api/rules rejects GET /api/rules's own output".

**Disposition in this PR**: disclosed honestly in `GATE-E-W6-E06-RULES-EDGE` scenario E (the user
can load the real export shape, see it fail, load the flattened shape, see it pass — never a
fabricated success and never an actual POST to the real endpoint), in
`CURRENT_STATE_AUDIT.md` (Finding F2), and in `ADMIN_CAPABILITY_PRESERVATION.md`. Not fixed here,
per the mission brief's explicit instruction not to fix production API behaviour in this wave.

## Secondary observation (same endpoint, lower confidence — included in the filed issue, not separately tracked)

The Rules page's native HTML import form posts without an `encType` override, so a real browser
submission would send `application/x-www-form-urlencoded` while the route handler calls
`request.json()`. This was not exercised with an automated test in this pass and is recorded as a
secondary, lower-confidence observation inside issue #865 rather than a second filing.

## No other blockers

No contradiction between the official E06 register row, the accepted ADRs, and current
production source required escalation beyond BLK-E06-01. No design-affecting or
architecture-affecting decision was required — this wave extends existing UI Lab conventions and
reuses existing canonical validators unchanged, so no new ADR was needed.

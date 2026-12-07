# Gate E W7 (E08) — Provider failure and staleness

`GATE-E-W7-E08-PROVIDER-FAILURE` (`src/app/dev/ui-lab/gate-e/e08-squad-proposal/provider-failure/`).

## Five distinct failure classes (section 11)

| Status | Meaning | Rendered behaviour |
|---|---|---|
| `NOT_CONFIGURED` | The capability was never turned on for this organisation — not an error. | "No proposal exists" message, deterministic facts still shown. |
| `UNAVAILABLE` | The provider could not be reached. | Same — no retry loop, no fabricated content. |
| `TIMEOUT` | The request timed out. | Same. |
| `INVALID_OUTPUT` | A structurally invalid response was rejected *before* any football validation ran. | Explicitly says the output was rejected pre-validation — never salvaged into a partial proposal. |
| `STALE` | A proposal exists but the planning state has materially changed since. | The proposal is shown, run through the real `validateSquadProposal()` pipeline, with disposition forced to `STALE` and an explicit "do not rely on it" note — never presented as current. |

These are exactly the five states required; they are implemented as one `ProviderFailureStatus`
union switched by a local `<select>`, never five separate pages (consistent with every other Gate E
wave's "compact scenario selector" convention).

## What never happens

- No deterministic "AI-like" fallback is generated and mislabelled as a provider result — the
  "Still available" section explicitly says these facts are "Matchboard-owned, not AI fallback
  content."
- No real provider request is made from any state, including the retry/state-switch control — the
  control's own on-page copy says so, and `e08NoMutations()`'s Playwright assertion
  (`e2e/ui-lab-gate-e.spec.ts`, "the simulated retry control never calls a real provider") and the
  `/api/ai/` request-interception check both confirm it empirically, not just by claim.
- No existing deterministic squad/formation fact is hidden because the provider failed —
  `computeExactFormationCoverage()` runs over the match's protected assignments regardless of
  `status`.

## Staleness is the same mechanism everywhere

`STALE` here is not a second, parallel staleness system — it reuses the exact
`computeFixtureFingerprint()`/`inputFingerprint` comparison documented in
`PROPOSAL_AND_VALIDATION_CONTRACT.md` and `DATA_TRUTH_AND_FIXTURES.md`. The provider-failure `STALE`
state builds a valid proposal, then deliberately changes one material fact
(`withParticipantPatch(match, "P08", { availableForMatch: false })`) without updating the
proposal's fingerprint, producing a genuinely stale outcome rather than a hand-typed one.

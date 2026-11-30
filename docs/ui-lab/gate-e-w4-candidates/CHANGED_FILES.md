# Gate E W4 — Changed Files (E04)

## New — candidate implementation (UI Lab only)

- `src/app/dev/ui-lab/gate-e/e04-opponent-context/page.tsx` — index linking to both states.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/e04-fixture-types.ts` — shared typed
  fixture shapes.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/e04-fixture-builders.ts` — pure
  derivation helpers (`buildOpponentHistory`, `buildCappedPreviousEncounters`) over raw encounter
  facts.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/e04-candidate-page.tsx` — shared page
  chrome, `?panel=` resolver.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/e04-date-format.ts` — Server-Component-
  safe Europe/Oslo date/time formatting (reuses `MATCHBOARD_DISPLAY_TIMEZONE`).
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/match-preparation-view.tsx` — Match
  Preparation panel composition.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/opponent-detail-view.tsx` — Opponent
  Detail panel composition.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/encounter-detail-list.tsx` — per-encounter
  `<details>` disclosure.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/directional-empty-history-note.tsx` —
  explicitly-labelled directional empty-history explainer.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/history-known/fixtures.ts`,
  `history-known/page.tsx` — `GATE-E-W4-E04-KNOWN`.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/history-unknown/fixtures.ts`,
  `history-unknown/page.tsx` — `GATE-E-W4-E04-UNKNOWN`.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/__tests__/fixture-integrity.test.ts` — 19
  evidence-integrity assertions, independently re-derived from raw facts.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/__tests__/pages.test.tsx` — 15 component-level
  behaviour assertions for both candidates.
- `docs/ui-lab/gate-e-w4-candidates/REVIEW_RECORD.md` — the independent review's findings and the
  remediation applied before this PR was opened.

## Modified — narrow, additive only

- `src/app/dev/ui-lab/gate-e/page.tsx` — added the E04 entry to the Gate E index list and summary
  text. No existing entry changed.
- `scripts/ui-lab-visual-review.mjs` — added 4 scenario entries
  (`gate-e-w4-e04-known-preparation`, `gate-e-w4-e04-known-opponent-detail`,
  `gate-e-w4-e04-unknown-preparation`, `gate-e-w4-e04-unknown-opponent-detail`). No existing
  scenario entry changed; no gate-check function (`isW3Route`/`isW4Route`/`isGateBRoute`/
  `isGateCRoute`) was touched — E04 does not need the `data-ui-lab-ready` wait gate, since every
  E04 view renders a real `<h1>` (`TouchlinePageHeader`) the script's existing generic `h1` wait
  already covers.
- `e2e/ui-lab-gate-e.spec.ts` — appended two new `test.describe` blocks (E04 known, E04 unknown) at
  the end of the file. No existing `test.describe` block changed.

Post-review remediation (see `REVIEW_RECORD.md`): `shared/opponent-detail-view.tsx` gained an
"Earlier encounters outside the recent window" section and a local `olderEncounterLabel()`
helper; `__tests__/fixture-integrity.test.ts` now imports `chanceCreationByMatchId` instead of
hand-copying it; `__tests__/pages.test.tsx` and `e2e/ui-lab-gate-e.spec.ts` each gained one new
test; `candidate_manifest.json` and `SCENARIO_REGISTER.md` were corrected to match.

## Explicitly NOT changed

No file under `src/components/matches/match-detail/`, `src/components/matches/match-insights/`,
`src/components/opponents/`, `src/components/touchline/`, `src/lib/matches/match-insights/`,
`src/lib/audit/`, `src/lib/opponents/`, `src/app/(app)/`, `prisma/`, or any auth/permissions file
was modified. Every production module this candidate reuses is imported, never edited.

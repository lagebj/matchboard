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
  `<details>` disclosure (gained `openMatchId`/`id` in the R3 remediation round).
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/local-previous-encounters.tsx` — **new in
  the remediation round (E04-R3)**: a narrow UI-Lab-only adapter rendering
  `PreviousEncountersDisplay`'s own identical markup/summary/W-D-L, with its two outbound links
  redirected from the real `/opponents/{id}`/`/matches/{id}` routes (meaningless for synthetic
  fixture ids) to a fixture-local `?open=<matchId>#e04-encounter-<matchId>` destination. Uses
  `next/link`'s `<Link>` (not a plain `<a>`), consistent with the component it mirrors — a MINOR
  finding from the remediation-round independent review, fixed the same round.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/directional-empty-history-note.tsx` —
  explicitly-labelled directional empty-history explainer.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/history-known/fixtures.ts`,
  `history-known/page.tsx` — `GATE-E-W4-E04-KNOWN`.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/history-unknown/fixtures.ts`,
  `history-unknown/page.tsx` — `GATE-E-W4-E04-UNKNOWN`.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/__tests__/fixture-integrity.test.ts` — 19
  evidence-integrity assertions, independently re-derived from raw facts.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/__tests__/pages.test.tsx` — 21 component-level
  behaviour assertions for both candidates (6 added in the remediation round: link-destination
  containment, `?open=` state including an unrecognised-value negative case, and DOM section
  order, for both candidates).
- `docs/ui-lab/gate-e-w4-candidates/REVIEW_RECORD.md` — the independent review's findings and the
  remediation applied before this PR was opened; appended with a second "Remediation review"
  section for the E04-R1–R4 fixes.
- `docs/arr/0055-opponent-tactical-evidence-has-two-unreconciled-presentation-systems.md`,
  `docs/arr/0056-opponent-score-has-two-unreconciled-sources.md` — new ARRs tracking BLK-E04-02
  and BLK-E04-04 (production gaps, not fixed in this PR).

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

## Remediation round 1 (independent review; see `REVIEW_RECORD.md`'s first section)

`shared/opponent-detail-view.tsx` gained an "Earlier encounters outside the recent window"
section and a local `olderEncounterLabel()` helper; `__tests__/fixture-integrity.test.ts` now
imports `chanceCreationByMatchId` instead of hand-copying it; `__tests__/pages.test.tsx` and
`e2e/ui-lab-gate-e.spec.ts` each gained one new test; `candidate_manifest.json` and
`SCENARIO_REGISTER.md` were corrected to match.

## Remediation round 2 (CI failure + further independent review; `REVIEW_RECORD.md`'s second section)

- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/match-preparation-view.tsx` — reordered
  (E04-R4): `MatchOpponentMemory`/`DirectionalEmptyHistoryNote` moved ahead of the "Ranked
  insights and current plan" placeholder, per ADR-0157 §6. `data-testid="e04-prep-*"` markers
  added to every position for DOM-order assertions.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/opponent-detail-view.tsx` — swapped
  `PreviousEncountersDisplay` for the new `LocalPreviousEncounters` adapter (E04-R3); threads
  `openMatchId` through to `EncounterDetailList`; added `id="e04-encounter-chronology"` for
  fragment navigation.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/encounter-detail-list.tsx` — added
  `openMatchId` prop and `id` attribute per row (E04-R3).
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/shared/e04-candidate-page.tsx` — added
  `resolveE04OpenMatchId()`.
- `src/app/dev/ui-lab/gate-e/e04-opponent-context/history-known/page.tsx`,
  `history-unknown/page.tsx` — thread the new `open` search param through to `OpponentDetailView`.
- `e2e/ui-lab-gate-e.spec.ts` — E04-R1 (unambiguous `TabRail`-scoped, `exact: true` locators
  replacing the ambiguous substring match; expanded into a full multi-step Back journey),
  E04-R2 (`toBeHidden`/`toBeVisible` replacing the invalid `not.toContainText()` against a
  collapsed native `<details>`), plus new tests: keyboard disclosure toggling, fixture-local
  encounter navigation, a synthetic-production-link audit (both candidates), and Match
  Preparation DOM section order (both candidates). Also fixed, after real local browser
  execution surfaced them: an ambiguous `getByText()` match against Next.js's own route-announcer
  live region (now `getByRole("heading", ...)`), and a console-error filter extended to the
  already-documented `net::ERR_FAILED`/`upgrade-insecure-requests` dev-server noise convention.
- `__tests__/pages.test.tsx` — mirrors the DOM-order and link-audit coverage above, plus
  `?open=` state tests (including an unrecognised-value negative case).
- `candidate_manifest.json`, `SCENARIO_REGISTER.md`, `INTERACTION_AND_STATE_AUDIT.md`,
  `VISUAL_VS_CURRENT.md`, `CURRENT_STATE_AUDIT.md`, `BLOCKERS.md` — updated to describe the
  corrected behaviour and the new production-gap tracking (GitHub issues #859/#860,
  `docs/arr/0055`/`0056`).

## Explicitly NOT changed

No file under `src/components/matches/match-detail/`, `src/components/matches/match-insights/`,
`src/components/opponents/`, `src/components/touchline/`, `src/lib/matches/match-insights/`,
`src/lib/audit/`, `src/lib/opponents/`, `src/app/(app)/`, `prisma/`, or any auth/permissions file
was modified. Every production module this candidate reuses is imported, never edited.

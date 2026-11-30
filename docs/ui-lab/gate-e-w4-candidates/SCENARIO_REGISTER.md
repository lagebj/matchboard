# Gate E W4 — Scenario Register (E04)

Status: `CANDIDATE` for both. One official register row, two child candidates.

| Candidate ID | Official row | State | Route | Captures | Interactions verified (Playwright) |
|---|---|---|---|---|---|
| `GATE-E-W4-E04-KNOWN` | E04 | Opponent history known | `/dev/ui-lab/gate-e/e04-opponent-context/history-known` (`?panel=opponent-detail` for the second panel) | desktop 1440×900 dark, mobile 390×844 light, both panels | compact memory shows real patterns/encounters, never a fabricated 0-0; Match Preparation → Opponent Detail navigation; direct-URL panel restore; browser Back restores panel; per-encounter detail-on-demand disclosure; "Review this evidence in Match Preparation" returns to the same match; keyboard-operable panel switch; no horizontal overflow at 390px; no Server Action/AI call; no console error |
| `GATE-E-W4-E04-UNKNOWN` | E04 | Opponent history unknown (linked, zero encounters) | `/dev/ui-lab/gate-e/e04-opponent-context/history-unknown` (`?panel=opponent-detail` for the second panel) | desktop 1440×900 dark, mobile 390×844 light, both panels | opponent remains identifiable; no fictional encounter/pattern/result anywhere; explicit directional empty-history note; real linked-opponent empty state in Opponent Detail; preparation checklist still renders; no horizontal overflow at 390px; no Server Action/AI call |

## Per-candidate acceptance

- **KNOWN** — opponent "Lysaker FK" (`opp-lysaker-fk`), own team "Nordstrand IL". 7 real historical
  encounters: the 5 most recent (2025-10 → 2026-11) fall inside `buildOpponentContext()`'s own
  `MAX_PREVIOUS_ENCOUNTERS = 5` cap and feed the compact memory with confirmed, non-fabricated
  results (2W-2D-1L, 10–7); the 2 oldest (2024-09 unrecorded result, 2025-04 cancelled) sit outside
  that cap; they are not in the compact memory or the capped encounter chronology, but are
  rendered, distinctly labelled ("Cancelled" / "Result not recorded"), in Opponent Detail's own
  "Earlier encounters outside the recent window" section (`data-testid="e04-older-encounters"`) —
  remediated after independent review found this claim was initially data-only, never rendered.
  Two recurring patterns clear the
  compact memory's own classification: PRESSING (CONSISTENT, RECENT — a problem in 2 of 3
  recorded meetings) and CHANCE_CREATION (MIXED, RECENT). A third, SET_PLAYS, is a genuine
  `SINGLE_OBSERVATION` and is correctly excluded from the compact memory while still visible,
  individually labelled, in the Opponent Detail encounter chronology.
- **UNKNOWN** — opponent "Brattholmen UIL" (`opp-brattholmen-uil`), same own team. A real, linked
  canonical identity with zero historical encounters — `buildOpponentContext()`'s own actual
  `{ ...EMPTY_CONTEXT, opponentTeamId }` return shape when its query finds no matches, and
  `getOpponentHistory()`'s own actual empty-matches return shape for a resolved `OpponentTeam`. A
  separate, fixture-only `unlinkedOpponentContext`/`unlinkedOpponentHistory` variant (not rendered
  by any route) proves the two negative states are distinguishable in the domain layer while
  rendering the identical honest "no history" memory in Match Preparation.

## Capture matrix

Registered in `scripts/ui-lab-visual-review.mjs`: `gate-e-w4-e04-known-preparation`,
`gate-e-w4-e04-known-opponent-detail`, `gate-e-w4-e04-unknown-preparation`,
`gate-e-w4-e04-unknown-opponent-detail` — on-demand only (ADR-0161), not automatic. No client-side
interaction fixture is registered for capture: the panel switch is a real URL navigation, so each
panel is its own capture entry rather than a mid-interaction screenshot.

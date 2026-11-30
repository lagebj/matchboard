# Gate E W3 — Scenario Register (E03, E07)

Status: `CANDIDATE` for all four. Two official register rows, two child candidates each.

| Candidate ID | Official row | State | Route | Captures | Interactions verified (Playwright) |
|---|---|---|---|---|---|
| `GATE-E-W3-E03-SPARSE` | E03 | Sparse season evidence | `/dev/ui-lab/gate-e/e03-season-review/sparse` | desktop 1440×900 dark, mobile 390×844 light | exactly 2 eligible stories render; no comparator (no earlier season) stated honestly; Teams/Development tab navigation; no horizontal overflow at 390px |
| `GATE-E-W3-E03-RICH` | E03 | Rich season evidence | `/dev/ui-lab/gate-e/e03-season-review/rich` | desktop 1440×900 dark, mobile 390×844 light | all 5 families render in fixed order; real `DeltaMetric` share comparator against a previous season, expressed in percentage points (−21.4 pp, from 35.0% to 13.6%), with both raw counts/denominators also visible; direct-URL tab restore (`?tab=development`); browser Back restores the prior tab; no horizontal overflow at 390px |
| `GATE-E-W3-E07-TWO-WINDOWS` | E07 | Supported seasonal theme comparison | `/dev/ui-lab/gate-e/e07-seasonal-themes/two-windows` | desktop 1440×900, mobile 390×844 | both themes render with distinct (`Stronger recently`/`Less evident recently`) trajectory labels and real `Established pattern` confidence labels (never `Emerging`); the directional window breakdown shows explicit earlier/recent date ranges and "N of M eligible matches" per theme; no Server Action/AI call is made; no horizontal overflow at 390px |
| `GATE-E-W3-E07-INSUFFICIENT` | E07 | Insufficient sample for comparison | `/dev/ui-lab/gate-e/e07-seasonal-themes/insufficient` | desktop 1440×900, mobile 390×844 | the real `TeamPatternsTab` empty-evidence state renders with the real match count; no trajectory/confidence label or fabricated trend appears anywhere; no Server Action/AI call is made; no horizontal overflow at 390px |

## Per-candidate acceptance

- **E03-SPARSE** — league season `gate-e-w3-e03-sparse-ls`, one team (Fjellsiden IF), 9 players.
  Only `OPPORTUNITY_DISTRIBUTION` (1 of 9 without core opportunity) and
  `UNRESOLVED_COACHING_THEMES` (1 active focus) clear the real selector's eligibility bar — every
  other family (movement, trend, recurring pattern) is a genuine zero, not a padded card. No
  earlier league season exists for this organisation, so the directional comparator panel states
  that honestly instead of fabricating a baseline.
- **E03-RICH** — league season `gate-e-w3-e03-rich-ls` (22 players, 2 teams: Fjellsiden IF,
  Kvisten IL) vs its own real previous season `gate-e-w3-e03-rich-ls-previous` (20 players, a
  materially different, independently-set opportunity-distribution fact: 7 of 20 vs 3 of 22). All
  five families clear the real selector's eligibility bar in fixed order. The comparator panel
  shows a real `DistributionBar` over the current season's own split and a real `DeltaMetric`
  against the previous season's own real story output.
- **E07-TWO-WINDOWS** — one team, a fixed 10-match season (`match-01`…`match-10`,
  `2027-02-14`→`2027-05-02`) run through the real, unmodified `buildTacticalThemePatterns()`.
  Two tactical-theme `TeamSeasonPattern` results, both the classifier's own real output: pressing
  (`STRENGTHENING`, `ESTABLISHED`, 6 matches total — 2 of 6 eligible earlier, 4 of 4 eligible
  recent) and defensive transition (`WEAKENING`, `ESTABLISHED`, 8 matches total — 6 of 6 eligible
  earlier, 2 of 4 eligible recent). Both independently clear the real `presentPattern()` path and
  are independently re-derived from the raw observation fixture by `seasonal-themes-fixtures.test.ts`.
- **E07-INSUFFICIENT** — same team context, 2 completed matches, zero `TeamSeasonPattern` rows
  (below the real engine's own sufficiency bar). The real `TeamPatternsTab` empty state renders
  unmodified; a directional note names the real sample count and the real confidence vocabulary
  without inventing a trend direction or percentage.

## Capture matrix

Mirrors Gate E W1/W2's registered default via `scripts/ui-lab-visual-review.mjs`'s `scenarios`
array (4 new slugs: `gate-e-w3-e03-sparse`, `gate-e-w3-e03-rich`, `gate-e-w3-e07-two-windows`,
`gate-e-w3-e07-insufficient`) — on-demand only (ADR-0161), not automatic. No interaction fixture
is registered for capture (unlike E02's continuity-match selection) since none of these four
candidates has a client-side selection state to capture mid-interaction.

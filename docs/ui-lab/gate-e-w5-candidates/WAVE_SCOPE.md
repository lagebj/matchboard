# Gate E — Wave 5 Scope (E05)

## Selection

The mission brief explicitly names E05 only ("Implement Gate E Wave 5, covering the Team Detail
experience... Only E05 is included in Wave 5. Do not include E06 or E08."). This continues the
same brief-authorised departure from "earliest unaccepted row" that Waves 3 and 4 already used —
see `SOURCE_RECONCILIATION.md` §3.

## Exact acceptance criteria

1. Primary acceptance question (register row, verbatim): "Less repeated header/cards, preserve
   admin features."
2. Team Detail maintains a stable team identity while presenting information and controls
   relevant to the currently selected tab.
3. Three distinct task states are demonstrated: Focus, Movement, History.
4. Preserve the existing Team Detail information architecture and established domain ownership.
5. Do not replace the production Team Detail page, reorganise the underlying football model, or
   create new administrative capabilities.
6. Required captures: desktop dark + mobile light (register row).

## Candidate states

| Candidate | Official row | State |
|---|---|---|
| `GATE-E-W5-E05-FOCUS` | E05 | Team Focus task |
| `GATE-E-W5-E05-MOVEMENT` | E05 | Player Movement task |
| `GATE-E-W5-E05-HISTORY` | E05 | Historical round review |

All three share one fixture family (`shared/e05-fixture-data.ts`) — same team ("Lions U12"), same
group ("Eagles U12 Group"), same selected League Season ("Autumn 2026"), same players, one
reconciled sequence of five finalized rounds plus one draft movement. See
`DATA_TRUTH_AND_FIXTURES.md`.

## Reused / new

- **Reused unmodified (production):** `TeamShield`, `TouchlinePageHeader`, `TabRail` (`pill`
  variant, `disabled` items for out-of-scope tabs), `Surface`, `SectionHeader`, `StatusPill`,
  `MovementArrow` (used with `compact={false}` instead of production's `compact`, closing the one
  real text-label gap — see `CURRENT_STATE_AUDIT.md`), `TouchlineButton`, `AppearanceControl`,
  `presentPattern()` (`@/lib/team-season-profile/presentation`).
- **Read but deliberately not imported into page-reachable code (transitively `"server-only"`,
  cannot be bundled into a client-reachable module — see `DATA_TRUTH_AND_FIXTURES.md`):
  `rankPatterns()`/`selectTopPatternKeys()`** (`@/lib/team-season-profile/build-profile`). The
  fixture's pattern order is pre-computed to match their real output exactly, verified by a
  node-environment test that imports and calls them directly
  (`__tests__/e05-fixture-integrity.test.ts`).
- **New, UI-Lab-only, directional:**
  - `E05IdentityHeader` — the stable team/group/season identity region plus the full 9-tab rail
    (3 enabled real routes, 6 `disabled` retained-capability references).
  - `E05SeasonPatternsRow` — a collapsed, single-row alternative to `TeamSeasonPatternSummary`'s
    full 3-card grid, reusing the exact same `PatternViewModel[]` and confidence/trajectory
    vocabulary (directional layout only — see `SOURCE_RECONCILIATION.md` §5 for the ADR-0156
    disclosure).
  - `E05FocusPanel` — a fixture-safe, local-state-only presentation of Team Focus lifecycle
    management (add/edit/complete/close/reopen), explicitly labelled "not saved," never calling a
    production Server Action.
  - `E05MovementList` — recorded movement with an explicit incoming/outgoing + role text label
    (`e05-movement-direction.ts`), closing the one real gap in production's `MovementEntry` (no
    `direction` field).
  - `E05HistoryList` — chronological finalized-round history with a local, per-round `<details>`
    disclosure in place of production's real `/rounds/{id}` links (which cannot resolve synthetic
    fixture ids), and an honest League-Season-scope disclosure (see §7 of
    `SOURCE_RECONCILIATION.md`).
  - `E05PageShell` — the UI-Lab-only chrome (back link, `AppearanceControl`, scenario label),
    mirroring the `E04CandidatePage` convention.

## Explicitly out of scope (brief §19)

- Any change to `src/components/team/team-detail.tsx` or any of its child tabs
  (`TeamFocusPanel`, `MovementTab`, `MovementCandidatesTab`, `RulesTab`, `HistoryTab`,
  `BestLineupTab`, `SquadTab`).
- Any change to Team Focus Server Actions, the movement-candidate lifecycle, rotation paths, the
  selection/recommended-lineup engine, or Team Season Profile (`build-profile.ts`,
  `load-profile-sources.ts`, `service.ts`).
- Any Prisma schema/migration change, auth/permissions change, or global styling/design-system
  change.
- Fixing the `finalizedRounds` League-Season-scoping gap found during this wave's audit (disclosed
  and tracked, not fixed — see `BLOCKERS.md`).

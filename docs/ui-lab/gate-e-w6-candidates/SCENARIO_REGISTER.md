# Gate E W6 (E06) — scenario register

One shared fixture family (`gate-e-w6-e06-administration`, v1) across all four scenarios — see
`DATA_TRUTH_AND_FIXTURES.md`. Official visual review states: **Desktop 1440×900 light** and
**Mobile 390×844 dark**; regression-only checks additionally cover narrow mobile (~320px),
desktop dark, and mobile light.

## GATE-E-W6-E06-SETTINGS

- **User question**: Where do I manage this organisation, and what am I allowed to change?
- **Route**: `/dev/ui-lab/gate-e/e06-administration/settings`
- **States**: synthetic role toggle — `OWNER` (default, every section visible) and ordinary
  member (`COACH`, Season administration / Advanced tools / Owner-only capabilities hidden).
- **Interaction**: role toggle (local state only); internal links to `rules-valid` and
  `group-access`; danger-zone buttons rendered and disabled, never enabled no-ops.

## GATE-E-W6-E06-RULES-VALID

- **User question**: What rules are active, and how can I change them safely?
- **Route**: `/dev/ui-lab/gate-e/e06-administration/rules-valid`
- **States**: canonical default-adjacent ruleset (3-day spacing, warning threshold 3, version 4);
  two existing active rotation paths.
- **Interaction**: edit + Save (local only, real `validateRuleConfig()`) + Cancel (restores prior
  values); rotation-path create form (real duplicate/same-team/required-field checks, canonical
  role set) with a "preview-created" badge on the resulting list entry.

## GATE-E-W6-E06-RULES-EDGE

- **User question**: What is wrong with this configuration, and how can I correct it?
- **Route**: `/dev/ui-lab/gate-e/e06-administration/rules-edge`
- **States** (five tabs, each independently fixture-safe):
  - A — both numeric fields invalid on load (negative spacing, negative threshold).
  - B — both numeric fields valid-but-concerning on load (spacing 10, threshold 0) → warnings,
    never errors.
  - C — rotation path with source = destination on load; corrects to a non-duplicate, distinct
    pair.
  - D — genuine zero-rotation-path empty state.
  - E — real export shape pasted into real `validateImportedRuleConfig()` (fails at the root),
    flat root-level shape (passes), and deliberately broken JSON (parse error) — never POSTs to
    `/api/rules`.

## GATE-E-W6-E06-GROUP-ACCESS

- **User question**: Who has access to this group, and how can I manage that access?
- **Route**: `/dev/ui-lab/gate-e/e06-administration/group-access`
- **States**: group switcher (U12 Group — has available members; U14 Group — none available) ×
  synthetic role toggle (`GROUP_COACH` — can mutate; `GROUP_VIEWER` — read-only, access still
  visible).
- **Interaction**: add access (member + canonical role, duplicate-safe by construction since the
  select only offers members without existing access), remove access (returns the member to the
  available pool).

## Regression coverage (not official scenarios)

- Gate E index discoverability: every implemented Gate E wave (E01–E05, E07) has a working link,
  plus the new E06 link — see `e2e/ui-lab-gate-e.spec.ts`'s "Gate E index discoverability" suite.

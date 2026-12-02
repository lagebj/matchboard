# Gate E W6 (E06) — efficient-density assessment

No rendered-screenshot baseline exists for production Settings/Rules/Group settings in this
environment (authenticated, real-organisation routes) — this is a structural comparison from
source, same limitation as prior Gate E waves (`NO_BASELINE_CAPABILITY`, see
`docs/ui-lab/gate-e-w5-candidates/CURRENT_STATE_AUDIT.md` for precedent).

| Dimension | Production Settings | E06-SETTINGS | Production Rules | E06-RULES-VALID/EDGE | Production Group settings | E06-GROUP-ACCESS |
|---|---|---|---|---|---|---|
| Major section wrappers (OWNER view) | 6 (`org-settings-client.tsx` renders Org info, Appearance, AI Advisor, Machine principals, Danger zone, plus the two discovery-section cards) | 6 (identity, structure/config, app install, season admin, advanced tools, owner-only) — same count, but task-first ordering | 3 stacked cards (rotation paths, configuration, import) sharing one page, no priority order | 2 (rules, rotation paths) on RULES-VALID; 1 tabbed card on RULES-EDGE replacing 5 separate always-rendered edge screenshots | 5 stacked cards (details, access, player pool, movement paths, danger zone) | 2 (identity header with role/group switch, access) — player pool/movement/danger-zone collapsed to named references, not deleted |
| Primary task position | Organisation identity card first, Season administration (admin-only) before role-agnostic Groups/Rules discovery | Identity, then Groups/Rules discovery immediately — the one thing every role can act on | Validation banner for the *saved* state, then rotation paths, then config, then import — no stated priority | Rules' current values and Save/Cancel are the first interactive thing on the page | Group identity, then access — but access sits after a full detail-edit form | Group identity + access are the entire first screen |
| Actions visible by default (RULES-VALID) | 1 "Add rotation path" behind a `<details>`, 1 "Save rules" always visible, 1 "Validate and import" always visible — three forms always rendered with no grouping | Save/Cancel for rules always visible; rotation-path create form always visible but its optional fields (priority/counts/cooldown) sit behind one `<details>` | — | — | — | — |
| Progressive disclosure | Rotation-path create form is the only `<details>` on the Rules page; nothing else collapses | RULES-VALID collapses rotation-path *optional* fields; RULES-EDGE collapses all five edge scenarios into one tabbed card instead of five permanently-rendered sections | — | — | — | — |
| Errors near fields | Rules banner shows saved-state errors at the top of the page, not next to the input that would need to change | Errors render with `data-field` immediately under the exact input, via `aria-invalid` + an adjacent message | — | — | Mutation errors render as one line above the action, not per-field | Not applicable (no free-text fields — selection-based form) |
| Multiple competing Save buttons | Rules page has 3 independent submit buttons (Save rules / Create rotation path / Validate and import) with equal visual weight | One primary action per section (Save+Cancel pair for rules; Create for paths) | — | — | 4 independent add/edit forms, each its own submit | 1 primary action (Add access) per group view |

## What changed and why

- **RULES-EDGE's tab consolidation** is the clearest density win: production doesn't have five
  separate always-visible edge-case screens to compare against (it has none — this is new
  coverage), so the comparison is against what *would* be five separate full-page candidates;
  consolidating them into one `Surface` with a `TabRail` keeps the official review scenarios
  (forms/edge states) reachable without five times the chrome.
- **E06-SETTINGS keeps the same section count** as production deliberately — the register's
  acceptance question is "efficient density **within the same tokens**", not "fewer sections than
  production regardless of what they're for." Season administration, Advanced tools, and
  Owner-only capabilities are real, distinct administrative responsibilities; collapsing them
  into fewer sections would misrepresent what's actually there.
- **E06-GROUP-ACCESS's 5→2 section count** is a genuine reduction, licensed by the register row's
  own scope note ("Groups and access") and by `ADMIN_CAPABILITY_PRESERVATION.md` disclosing the
  other three sections as named references rather than silently dropping them.

No arbitrary density percentage is claimed anywhere in this document — every row above is a
concrete, countable difference traceable to a specific source file.

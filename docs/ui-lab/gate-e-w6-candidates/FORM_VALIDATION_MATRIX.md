# Gate E W6 (E06) — form validation matrix

State vocabulary (documentation only — not a new exported domain type):
`PRISTINE` → `DIRTY` → (`VALID` | `INVALID`) → `SAVING_LOCAL` → `SAVED_LOCAL` | `ERROR`.

## Rules form (RULES-VALID / RULES-EDGE scenarios A/B)

| Field | Required | Canonical rule | Error code | Warning code |
|---|---|---|---|---|
| `minDaysBetweenAnyMatches` | Yes | ≥ 0 | `rules_min_days_negative` | `rules_min_days_high` (> 7) |
| `warningThreshold` | Yes | ≥ 0 | `rules_warning_threshold_negative` | `rules_warning_threshold_zero` (= 0) |

All four codes come from the real, unmodified `validateRuleConfig()` — none invented. Save is
blocked only by `errors.length > 0`; warnings never block Save, and are rendered in a visually
distinct (amber) style from errors (red).

**Edit mechanics**: the two numeric fields are edited as raw text internally (not a number
state updated via `Number.parseInt(...) || 0`) specifically so a user can type a leading `-` for a
negative value without the input fighting back to `0` mid-keystroke — covered by
`e06-rules-edge-view.test.tsx`'s "scenario A" test, which types the literal sequence and checks
the resulting value, not just the final state.

## Rotation path create form (RULES-VALID) / validate form (RULES-EDGE scenario C)

| Field | Required | Rule | Source |
|---|---|---|---|
| `fromTeamId` | Yes | non-empty | `createRotationPathAction` |
| `toTeamId` | Yes | non-empty, ≠ `fromTeamId` | `createRotationPathAction` |
| `role` | Yes | one of `SUPPORT`/`DEVELOPMENT`/`BACKFILL` | `createRotationPathAction`'s `VALID_ROLES` |
| (fromTeamId, toTeamId, role) | — | no existing path with the same triple | `createRotationPathAction`'s duplicate check |
| `purpose`, `priority`, counts, `cooldownRounds` | No | optional ints where numeric | `createRotationPathAction` |

Not invented: team existence/group-access checks exist in production but require real
organisation data (`db.team.findFirst`, `requireTeamGroupAccess`) — not reproducible against a
synthetic fixture id, so they are **not** claimed as reproduced here (see
`ADMIN_CAPABILITY_PRESERVATION.md`).

## Import validation (RULES-EDGE scenario E)

| Field | Required at root | Rule | Error code |
|---|---|---|---|
| `name` | Yes | non-empty string | `import_name_missing` |
| `minDaysBetweenAnyMatches` | Yes | number ≥ 0 | `import_field_type` |
| `warningThreshold` | Yes | number ≥ 0 | `import_field_type` |

If all three pass, `validateImportedRuleConfig()` additionally runs `validateRuleConfig()` on the
result — so a structurally valid but numerically invalid import still errors with the same codes
as the rules form. The real `GET /api/rules` export envelope nests these three fields under
`rules`, so it fails `import_name_missing` (and the two `import_field_type` errors) at the root —
this is the disclosed production contract mismatch (`BLOCKERS.md`), not a candidate defect.

## Group access form

| Field | Required | Rule | Source |
|---|---|---|---|
| Member | Yes | must be in the available pool (not already granted access to this group) | `addGroupAccessAction` + candidate's available-members derivation |
| Role | Yes | `GROUP_COACH` or `GROUP_VIEWER` | `addGroupAccessAction`'s `VALID_GROUP_ACCESS_ROLES` |

Duplicate assignment is prevented structurally (the select only lists members without existing
access), matching production's own effective behaviour (its action would otherwise attempt to
create a second `GroupAccess` row for the same membership/group pair).

## Save/Cancel/Error semantics (verified by component tests, not asserted in prose alone)

- A valid Save changes local state, clears the dirty flag, and shows a truthful preview-only
  message — never "saved to your organisation".
- An invalid Save is blocked (`disabled`); nothing changes; the per-field error remains visible.
- Cancel restores the exact previously-saved local values, discarding the pending edit.
- A failed rotation-path/import validation never clears the user's entered values.

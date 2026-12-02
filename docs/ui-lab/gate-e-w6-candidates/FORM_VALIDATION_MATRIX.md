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

**Edit mechanics (corrected — PR #866 remediation, E06-R1):** the two numeric fields are edited
as raw text internally so a user can type a leading `-` for a negative value without the input
fighting back mid-keystroke. The initial implementation coerced that text to a number with
`Number(text)` and fell back to `0` on `NaN` — which meant `Number("")` and `Number("   ")` both
silently became the valid-looking value `0`, so an emptied or malformed field could reach Save
uncaught. The corrected contract, in `shared/e06-numeric-input.ts`:

1. **Raw-input syntax check** (`parseWholeNumberInput()`) — "is this text a whole number at
   all": empty/whitespace-only → a `This field is required.` error; anything that isn't
   `^-?\d+$` (fractional, non-numeric, exponential) → an `Enter a whole number…` error;
   outside `Number.isSafeInteger` range → an `Enter a smaller whole number.` error. A
   syntactically valid **negative** integer (e.g. `-1`) passes this check — rejecting negative
   values is canonical validation's job, not the parser's.
2. **Canonical domain validation** (`validateRuleConfig()`, unmodified) — only runs once the raw
   input is syntactically valid, and decides whether that number violates an established rule
   (e.g. `rules_min_days_negative`).
3. **`fieldStatus()`** combines the two per field: a raw parse failure always wins (canonical
   validation never even runs against malformed input); otherwise every matching canonical
   error/warning for that field is shown (not just the first, in case two apply at once).

Save is permitted only when every required raw input is valid, canonical validation has zero
errors, **and** the draft differs *semantically* (by parsed numeric value, not raw text — see
"Semantic dirty-state consistency" below) from the last locally saved configuration — never when a
raw input is malformed, regardless of what number it might have coerced to. Covered by
`__tests__/e06-numeric-input.test.ts` (parser-level, independent expectations) and the "E06-R1"
describe blocks in `e06-rules-valid-view.test.tsx`/`e06-rules-edge-view.test.tsx`
(component-level, real browser-typeable transitions only).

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

## Feedback invalidation on edit (corrected — PR #866 remediation, E06-R2)

The initial implementation stored a validation/save/creation result independently of the draft
that produced it, so an edit after the fact could leave a stale success or failure describing
values the user had already changed. Every result-bearing scenario now clears its own result the
moment the relevant input changes, before the user clicks Validate/Save/Create again:

- **RULES-VALID** — editing either numeric field after a successful Save hides the "Updated in
  this preview only" banner (it's keyed on `savedBanner && !dirty`, and any edit makes `dirty`
  true again). Changing any rotation-path draft field (`updatePathDraft()`) clears both
  `pathError` and `pathCreated` immediately — a stale "already exists" or "Added in this preview
  only" can never describe the field values currently in the form.
- **RULES-EDGE scenario C** (`InvalidPathScenario`) — `handleFromChange`/`handleToChange`/
  `handleRoleChange` each clear `error`/`created` before the user clicks "Validate this path"
  again; a prior "Would be accepted" never survives an unvalidated change to the path it
  described.
- **RULES-EDGE scenario E** (`ImportValidationScenario`) — `updateText()` clears `result`/
  `parseError` on every textarea edit *and* on every "Load …" button, including before the first
  Validate click (the muted "Not yet validated for the current text." hint covers that state, so
  the user is never left with no explanation at all).

Covered by the "E06-R2" describe blocks in both component test files and by new Playwright tests
(`e2e/ui-lab-gate-e.spec.ts`) exercising the same transitions against the real running app.

## Accessible field-error relationships (corrected — PR #866 remediation, E06-R4)

Every numeric field, and every select/textarea whose error isn't attributable to one specific
field, now carries `aria-invalid` (`true` for an error, `false` otherwise — never merely absent)
and, whenever a message is shown, an `aria-describedby` pointing at a real, co-rendered element
id (`useId()`-generated, cleared along with the message once it no longer applies). Multiple
simultaneous issues on one field (e.g. two canonical warnings) are rendered together under the
same id rather than only the first being shown. Covered by the "E06-R4" describe blocks and by
new Playwright `aria-invalid`/`aria-describedby` assertions resolving the referenced element by
id, not just checking the attribute's presence.

## Deterministic synthetic export timestamp (corrected — PR #866 remediation, E06-R3)

`exportRuleConfig()` (real, unmodified, `src/lib/rules/validate-rules.ts`) stamps `exportedAt`
with `new Date().toISOString()`. RULES-EDGE scenario E's "real export shape" now overrides that
one field with `fixture.identity.fixedDateTimeUtc` (`2026-11-30T08:00:00.000Z`) after calling the
real function, keeping every other field — `version`, the nested `rules` object — exactly as the
canonical export produces it. Verified by a fake-timers component test (two renders, system clock
advanced between them, identical `exportedAt` both times) and by `e06-fixture-data.test.ts`
confirming the fixture-time-stamped envelope is still rejected by `validateImportedRuleConfig()`
at the root — issue #865 remains represented honestly, unaffected by this fix.

## Semantic dirty-state consistency (corrected — PR #866 remediation, E06-R5)

RULES-VALID's dirty-state check originally compared the raw input text against the saved
configuration as strings: `minDaysText.trim() !== String(savedRules.minDaysBetweenAnyMatches)`.
`parseWholeNumberInput()` correctly accepts leading zeros (`"03"` parses to `3`, `"004"` to `4`),
so a textually-different-but-numerically-equal re-entry (`"03"` against a saved `3`) was reported
as dirty, and — more seriously — a successful Save of a reformatted value (`"004"` → saved `4`)
left `minDaysText` unchanged at `"004"`, so the raw-string comparison kept reporting the form as
dirty forever afterwards: Save never re-disabled, and the preview-only confirmation banner (gated
on `savedBanner && !dirty`) never appeared, even though the save had genuinely succeeded.

Fixed by making `dirty` a function of the **parsed numeric value**, not the raw string:

```ts
const dirty =
  !minDaysParsed.valid ||
  !warningParsed.valid ||
  minDaysParsed.value !== savedRules.minDaysBetweenAnyMatches ||
  warningParsed.value !== savedRules.warningThreshold;
```

Malformed raw input is always dirty (there is no numeric value for it to compare equal to), so
`canSave`'s existing `rawValid && validation.errors.length === 0 && dirty` contract is unaffected —
a malformed field still blocks Save on its own raw-validity term, independent of `dirty`.

`handleSave()` also normalises the displayed text to the committed numeric value after a
successful Save (`setMinDaysText(String(draftRules.minDaysBetweenAnyMatches))`, and the same for
`warningText`), so `"004"` becomes `"4"` on screen immediately — the input and the saved
configuration always describe the same value once Save succeeds, and `dirty` is `false` straight
away rather than waiting for a subsequent re-render to notice a "textual" mismatch that was never
going to resolve on its own.

Covered by the "E06-R5" describe block in `e06-rules-valid-view.test.tsx` (zero-padded re-entry is
not dirty; `"004"` saves as `4` and normalises; `"000"` saves as `0` and still shows the real
zero-threshold warning both before and after Save; saving one field never touches the other
field's text; malformed input is always dirty regardless of the last saved value) and by two new
Playwright tests exercising the `"03"` and `"004"` cases against the real running app.

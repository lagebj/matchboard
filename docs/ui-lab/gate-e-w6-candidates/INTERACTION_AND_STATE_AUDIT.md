# Gate E W6 (E06) — interaction and state audit

## State ownership

Each candidate owns its own React state, initialised from the shared fixture; nothing persists
across routes (disclosed in each page's preview banner, never implied as backend persistence).
Navigating away and back re-initialises from the fixture, same as a real page reload would for an
un-saved production form.

## Per-candidate state machines

**RULES-VALID / RULES-EDGE (rules fields)**: `minDaysText`/`warningText` (raw strings,
`PRISTINE`→`DIRTY`) are first checked for raw syntax validity by `parseWholeNumberInput()`
(shared `shared/e06-numeric-input.ts`), independent of and prior to canonical validation —
**corrected in PR #866 remediation (E06-R1)**, replacing an earlier `Number(text) || 0` fallback
that silently turned an empty/malformed field into the valid-looking value `0`. Only when both
fields are syntactically valid does a derived `draftRules` object feed the real
`validateRuleConfig()` (`VALID`/`INVALID`). Save (`SAVING_LOCAL`→`SAVED_LOCAL`) commits only when
every raw input is syntactically valid, `errors.length === 0`, **and** the draft differs from the
last saved configuration; Cancel resets the text state to the last-saved values and clears the
confirmation banner. A prior save's confirmation banner is gated on `savedBanner && !dirty`, so
any further edit (which makes `dirty` true again) hides it automatically — **corrected in PR #866
remediation (E06-R2.C)**.

`dirty` itself compares the **parsed numeric value** against the saved configuration, not the raw
text — **corrected in PR #866 remediation (E06-R5)**, replacing an earlier raw-string comparison
(`minDaysText.trim() !== String(savedRules.minDaysBetweenAnyMatches)`) that treated a
same-value reformat (`"03"` against a saved `3`) as dirty, and — because `handleSave()` committed
the parsed number without updating the displayed text — left a successfully-saved form stuck
reporting `dirty: true` forever whenever the saved text happened to use leading zeros (`"004"`
saved as `4`, text still `"004"`, so the stale string comparison never matched again). `handleSave()`
now also normalises `minDaysText`/`warningText` to `String(draftRules.<field>)` on every successful
Save, so the displayed text and the semantic dirty check never diverge.

**RULES-VALID (rotation path)**: a single `pathDraft` object, validated on submit against the
same four checks as `createRotationPathAction` (required fields, distinct teams, canonical role,
duplicate triple). A rejected submission (`ERROR`) retains `pathDraft` unchanged; an accepted
submission appends to the local `paths` array and resets the draft. Every field-level edit to the
draft (`updatePathDraft()`) also clears any previous `pathError`/`pathCreated` result before the
next submission — **corrected in PR #866 remediation (E06-R2.C)**, replacing a prior
implementation where a stale error or creation confirmation could survive an edit to the exact
fields it described.

**RULES-EDGE**: five independent scenario components, each with its own local state — switching
tabs does not reset sibling scenarios' state, but also does not need to, since each scenario is
self-contained and fixture-seeded. Scenario C (`InvalidPathScenario`) and scenario E
(`ImportValidationScenario`) both clear their stored Validate result the instant a relevant input
changes (team/role selects; the pasted JSON text, including via the "Load …" buttons) rather than
only when the user clicks Validate again — **corrected in PR #866 remediation (E06-R2.A/B)**.
Before any Validate click (including right after an edit), scenario E now shows an explicit "Not
yet validated for the current text." hint rather than leaving a blank, ambiguous state.

**GROUP-ACCESS**: `accessByGroup` is a map keyed by group id, so switching the group tab shows
that group's own list without cross-contamination; `availableMembers` is derived (not stored) from
`currentAccess`, so removing access immediately and correctly returns a member to the available
pool without a separate "undo" state to keep in sync.

**SETTINGS**: a single `previewRole` enum drives which sections render; no other state.

## Verified behaviours (component tests)

- No candidate ever calls `fetch` — asserted with a `fetch` spy in every interaction test file.
- Cancel genuinely restores prior values (not just visually — the underlying input value is
  asserted).
- A rejected rotation-path/group-access/import submission never mutates the list it was trying to
  change.
- Switching the synthetic role or group tab does not lose the other dimension's state.

## Accessibility

- Every input has an associated `<label>` (implicit, wrapping the control).
- `aria-invalid` is set on the two rule fields — `true` when `fieldStatus()` reports `"error"`
  (a raw parse failure or a canonical domain error), `false` otherwise (never simply omitted, so
  assistive tech always gets an explicit current state).
- **Corrected in PR #866 remediation (E06-R4):** whenever a field (or, for the rotation-path
  selects, a shared form-level error) has a visible message, the control also carries
  `aria-describedby` pointing at that message's `useId()`-generated id; the reference and the
  element are added and removed together, so there is never a dangling `aria-describedby` with
  no matching element, nor a visible message with no accessible relationship to its control.
  Multiple simultaneous issues on one field are rendered under the same id rather than only the
  first being shown. Covered in both component test files' "E06-R4" describe blocks and by new
  Playwright assertions that resolve the referenced element by id and check its text.
- Error/warning blocks use `role="alert"` for errors (non-blocking warnings deliberately do not,
  so they are not announced with the same urgency as a blocking error).
- The synthetic role toggles use `role="radiogroup"`/`role="radio"` with `aria-checked`, not a
  plain `<select>`, since they are mutually exclusive, always-visible options rather than a
  space-constrained dropdown.
- Focus is never programmatically stolen; every control remains reachable via standard Tab order.

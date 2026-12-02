# Gate E W6 (E06) — interaction and state audit

## State ownership

Each candidate owns its own React state, initialised from the shared fixture; nothing persists
across routes (disclosed in each page's preview banner, never implied as backend persistence).
Navigating away and back re-initialises from the fixture, same as a real page reload would for an
un-saved production form.

## Per-candidate state machines

**RULES-VALID / RULES-EDGE (rules fields)**: `minDaysText`/`warningText` (raw strings,
`PRISTINE`→`DIRTY`) feed a derived `draftRules` object, validated live via the real
`validateRuleConfig()` (`VALID`/`INVALID`). Save (`SAVING_LOCAL`→`SAVED_LOCAL`) only commits when
`errors.length === 0`; Cancel resets the text state to the last-saved values and clears the
confirmation banner.

**RULES-VALID (rotation path)**: a single `pathDraft` object, validated on submit against the
same four checks as `createRotationPathAction` (required fields, distinct teams, canonical role,
duplicate triple). A rejected submission (`ERROR`) retains `pathDraft` unchanged; an accepted
submission appends to the local `paths` array and resets the draft.

**RULES-EDGE**: five independent scenario components, each with its own local state — switching
tabs does not reset sibling scenarios' state, but also does not need to, since each scenario is
self-contained and fixture-seeded.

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
- `aria-invalid` is set on the two rule fields when the real validator reports a field-level
  error.
- Error/warning blocks use `role="alert"` for errors (non-blocking warnings deliberately do not,
  so they are not announced with the same urgency as a blocking error).
- The synthetic role toggles use `role="radiogroup"`/`role="radio"` with `aria-checked`, not a
  plain `<select>`, since they are mutually exclusive, always-visible options rather than a
  space-constrained dropdown.
- Focus is never programmatically stolen; every control remains reachable via standard Tab order.

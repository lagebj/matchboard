# Gate E W5 — Administrative Capability Preservation Matrix (E05)

Required E05-specific deliverable (mission brief §13). Every row is sourced from direct inspection
of `src/components/team/team-detail.tsx` and its child tabs/actions (see `CURRENT_STATE_AUDIT.md`
§C for the file:function citations). "Preserved location" states where the capability lives in
**production**, unchanged by this wave. "Candidate treatment" states how the E05 UI Lab candidate
represents (or deliberately does not represent) the capability, per brief §13 "A capability is not
preserved merely because its name appears in a comment."

| Capability | Current owner (production) | Preserved location (production, unchanged) | Candidate treatment |
|---|---|---|---|
| Core player add/remove | `SquadTab` (`team-detail.tsx`) → `updatePlayerCoreTeamAction` | Squad tab, unchanged | Out of E05's three target states (Focus/Movement/History) — not rendered in the candidate at all; referenced only in this matrix and in `WAVE_SCOPE.md`'s "other existing tabs" treatment. No misleading placeholder. |
| Round pin in/out/unpin | `PinControl` (`team-detail.tsx`) → `pinPlayerAction`/`unpinPlayerAction` | Current Round tab, unchanged | Out of scope (Current Round is not one of Focus/Movement/History) — not represented. |
| Recommended lineup / formation management | `BestLineupTab` (`best-lineup-tab.tsx`) | Recommended lineup tab, unchanged | Out of scope — not represented. |
| Movement candidate create | `MovementCandidatesTab` form (`team-detail.tsx`) → `createMovementCandidateAction` | Possible movement tab, unchanged | The Movement candidate (`GATE-E-W5-E05-MOVEMENT`) shows a **read-only contextual link** to "Possible movement" (the real production tab name) alongside recorded movement, per brief §9 "may expose contextual access to Possible movement" — it does not reimplement candidate creation. The link is a local, fixture-scoped placeholder to the candidate's own shell (not a synthetic production route), explicitly labelled as a reference to the real tab, never an enabled mutation control. |
| Movement candidate pause/reactivate/delete | same file → `toggleMovementCandidateStatusAction`/`deleteMovementCandidateAction` | Possible movement tab, unchanged | Same treatment as above — discoverable reference only, no mutation. |
| Rotation path create | `RulesTab` (`team-detail.tsx`) → `RotationPathCreateForm` | Rules & Links tab, unchanged | The Movement candidate's contextual-access row also references "Rules & Links" by name (brief §9 "may expose contextual access to ... Rules & Links") as a labelled reference, not a functional control. |
| Rotation path update/toggle active/delete | `RotationPathCard` (`src/components/rules/rotation-path-card.tsx:5`) → `updateRotationPathAction`/`toggleRotationPathActiveAction`/`deleteRotationPathAction` | Rules & Links tab, unchanged | Same discoverable-reference treatment as rotation path create — named, not reproduced. |
| Team Focus create | `TeamFocusPanel` → `createTeamFocusAction` | Focus tab, unchanged | The Focus candidate (`GATE-E-W5-E05-FOCUS`) demonstrates this as a **fixture-local, real interaction**: an "Add focus" affordance that opens a local form and appends a new focus to local component state (capped at `MAX_ACTIVE_PER_TEAM = 3`, matching the real server constraint), explicitly labelled "Local to this candidate — not saved" per brief §8. No Server Action is called. |
| Team Focus edit | same file → `updateTeamFocusAction` | Focus tab, unchanged | Same fixture-local treatment — editing a focus's statement/context updates local state only, reversibly, with the same "not saved" disclosure. |
| Team Focus complete/close/reopen | same file → `completeTeamFocusAction`/`closeTeamFocusAction`/`reopenTeamFocusAction` | Focus tab, unchanged | Same fixture-local treatment — these lifecycle transitions are real local-state transitions (a completed focus actually moves from "active" to "past" in the candidate's own rendered list), never calls to the production Server Actions. Reopening enforces the same `MAX_ACTIVE_PER_TEAM = 3` cap as production's `reopenTeamFocus()` — a gap found and fixed during remediation (E05-R2): the Reopen button is disabled and an explanatory message shown once the team is already at the cap. |
| Squad settings | `team-detail.tsx` → link to `/teams/{id}/configuration` | Header actions, unchanged | Represented as a **discoverable reference link** in the candidate's contextual-administration region (brief §11 "Contextual administration" bucket), pointing at the candidate's own shell (not a real production URL built from a synthetic id), labelled "Squad settings (production)". |
| Auto-select teams | `team-detail.tsx` → link to `/groups/{slug}?tab=composition` | Header actions, unchanged | Same discoverable-reference treatment as Squad settings — named, not wired to a synthetic production route. |
| Global rules | `RulesTab` → link to `/rules` | Rules & Links tab, unchanged | Referenced by name only alongside the Rules & Links contextual-access row (Movement candidate). |
| Previous/Next team navigation | `team-detail.tsx` header actions | Header actions, unchanged | Not represented — these navigate between *different* teams, which would break E05's own "stable team identity" requirement (brief §12 "Stable selection") if wired to anything real; omitted entirely rather than faked. |
| Back to group / All teams navigation | `team-detail.tsx` header actions | Header actions, unchanged | Represented as a single "Back to group" reference in the candidate's stable identity region (brief §11 "Stable identity region... Group or Teams overview"), collapsing the production's duplicated group-link + "Back to group" button (`CURRENT_STATE_AUDIT.md` §D.1) into one, since removing duplication is exactly E05's own ask — not a capability removal (the destination is the same production route, named once instead of twice). |

## Coverage check

Every administrative capability inventoried in `CURRENT_STATE_AUDIT.md` §C appears above. None are
silently dropped from the matrix; capabilities outside Focus/Movement/History (Squad, Current
Round, Recommended lineup) are explicitly marked "out of scope, not represented" rather than
omitted from the table, satisfying brief §13's "no capability is implied removed." No row claims a
fixture-local action persists; the only two rows with a real local effect (Focus create/edit and
Focus lifecycle transitions) say so explicitly and are verified by component tests
(`INTERACTION_AND_STATE_AUDIT.md` once implementation lands) asserting no Server Action is
invoked.

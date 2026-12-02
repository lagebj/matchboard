# Gate E W6 (E06) — permission and action contract

Every visible administrative action across the four candidates, its real production owner, and
its candidate behaviour. "Interactive" = responds to user input. "Local state only" = no `fetch`,
no Server Action, no API route is ever called (verified by a `fetch`-spy in every component test).

| Action | Owning surface | Real production action | Required role (production) | Candidate behaviour | Interactive | Modifies local state | Modifies production | Error/confirmation |
|---|---|---|---|---|---|---|---|---|
| Switch synthetic role (Settings) | E06-SETTINGS | n/a — fixture-only | n/a | Re-renders visible sections | Yes | Yes (preview role) | No | n/a |
| Open Groups/Rules discovery link | E06-SETTINGS | n/a | n/a | Real Next.js navigation to another E06 route | Yes | No | No | n/a |
| Season administration reference | E06-SETTINGS | `season-administration-section.tsx` | OWNER/ADMIN | Named, non-interactive reference | No | No | No | n/a |
| Advanced tools references (Simulation/Workbench/Evidence rebuild) | E06-SETTINGS | respective routes | OWNER/ADMIN | Named, non-interactive references | No | No | No | n/a |
| AI Advisor / Machine principals references | E06-SETTINGS | `ai-advisor-section.tsx` / principal actions | OWNER | Named, non-interactive references; no credential shown | No | No | No | n/a |
| Suspend/Delete organisation buttons | E06-SETTINGS | `suspendOrganisationAction`/`deleteOrganisationAction` | OWNER | Rendered **disabled**, `title` explains why | No (disabled) | No | No | n/a |
| Edit rule values | E06-RULES-VALID | n/a (form input) | n/a | Local draft text state | Yes | Yes | No | Real `validateRuleConfig()` per field |
| Save rules | E06-RULES-VALID | `saveRulesAction()` | mutation role | Commits local draft to local "saved" state; blocked while errors exist | Yes | Yes | **No** | Preview-only confirmation banner |
| Cancel rule edit | E06-RULES-VALID | n/a | n/a | Restores local draft to last-saved local values | Yes | Yes | No | n/a |
| Create rotation path | E06-RULES-VALID | `createRotationPathAction()` | mutation role + `requireTeamGroupAccess` × 2 | Real required-field/same-team/duplicate/role checks; appends to local list with a "preview-created" badge | Yes | Yes | **No** | Error retains entered values; success is explicitly preview-only |
| Edit invalid rule values (scenarios A/B) | E06-RULES-EDGE | n/a | n/a | Local draft text state, real `validateRuleConfig()` | Yes | Yes | No | Per-field errors/warnings |
| Validate rotation path (scenario C) | E06-RULES-EDGE | n/a — demonstrates `createRotationPathAction()`'s checks | n/a | Same real checks as RULES-VALID's create form, never actually creates | Yes | Yes (draft only) | No | Error retains entered values |
| Validate import JSON (scenario E) | E06-RULES-EDGE | demonstrates `validateImportedRuleConfig()` | n/a (export: any member; import: mutation role) | Runs the real validator against pasted/loaded JSON | Yes | Yes (local result only) | **No — never POSTs to `/api/rules`** | Parse errors and field errors both shown, never conflated |
| Switch group tab | E06-GROUP-ACCESS | n/a | n/a | Re-renders the selected group's access/available-members state | Yes | No | No | n/a |
| Switch synthetic role (Group access) | E06-GROUP-ACCESS | n/a | n/a | Shows/hides mutation controls | Yes | Yes (preview role) | No | n/a |
| Add group access | E06-GROUP-ACCESS | `addGroupAccessAction()` | mutation role + `requireGroupMutationRole` (`GROUP_COACH` on that group, or org OWNER/ADMIN) | Appends to local access list for that group; removes member from local available pool | Yes | Yes | **No** | Select only offers members without existing access — duplicate assignment is structurally prevented, not just rejected after the fact |
| Remove group access | E06-GROUP-ACCESS | `removeGroupAccessAction()` | same as above | Removes from local access list; member returns to local available pool | Yes | Yes | **No** | n/a |
| Other group administration references (creation, details edit, player pool, movement paths, deactivation) | E06-GROUP-ACCESS | respective production routes/actions | mutation role (+ group access where applicable) | Named, non-interactive references | No | No | No | n/a |

## Strict rule compliance

Every *enabled* action above either changes fixture-local state, validates fixture-local input,
opens a real UI Lab navigation, or cancels a local edit — never a no-op, never a link to a
synthetic production id, never a fake success message, never a fake database save, never a fake
credential, and the two disabled buttons (suspend/delete) are disabled, not fake-enabled.

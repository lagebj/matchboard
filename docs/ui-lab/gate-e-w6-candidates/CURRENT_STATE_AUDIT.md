# Gate E W6 (E06) — current-state audit

Source files inspected directly (no inference from the handoff bundle or memory of prior waves):

- `src/app/(app)/o/[orgSlug]/settings/page.tsx`, `org-settings-client.tsx`,
  `settings-discovery-sections.tsx`, `season-administration-section.tsx`
- `src/app/(app)/rules/actions.ts`, `src/app/(app)/o/[orgSlug]/rules/page.tsx`,
  `src/components/rules/rules-form.tsx`, `rotation-path-create-form.tsx`, `rotation-path-card.tsx`
- `src/lib/rules/get-rules.ts`, `src/lib/rules/validate-rules.ts`, `src/app/api/rules/route.ts`
- `src/app/(app)/o/[orgSlug]/groups/actions.ts`,
  `src/app/(app)/o/[orgSlug]/groups/[groupSlug]/settings/group-settings-client.tsx`
- `src/lib/auth/actor-context.ts`, `prisma/schema.prisma` (`OrganisationRole`, `GroupAccessRole`,
  `SelectionRole`, `RotationPath`)

## A. Information hierarchy

**Settings** (`settings/page.tsx` + `org-settings-client.tsx` + `settings-discovery-sections.tsx`):
shown before any task — organisation identity card, then (conditionally) Season administration,
then Structure/App-install/Advanced-tools discovery rows, then the full `OrgSettingsClient` (org
info edit form, appearance, owner-gated AI Advisor, owner-gated machine principals, owner-gated
danger zone). This is **not** pure redundancy — each block is a distinct administrative
responsibility — but Season administration (admin-only, often not the visiting member's task) sits
ahead of the role-agnostic Groups/Rules discovery rows, pushing the thing everyone can act on
below something most members cannot.

**Rules** (`rules/page.tsx`): one page, no tabs — current-rules validation banner (against the
*saved* config, not the form), rotation-path graph + list + collapsed create-form `<details>`,
then the rules edit form, then an import/export block. Three independent forms share one page
with no section-level visual priority; the import form's description text and the create-path
form's description text repeat similar phrasing ("paste ... JSON" / "why this path exists").

**Group settings** (`group-settings-client.tsx`): group identity (edit-in-place), group access
list + add form, player pool list + add form, movement paths list + add form, danger zone — five
stacked sections of roughly equal visual weight, each in its own `rounded-lg border p-4` card,
regardless of how often a given coach actually touches that section.

**Repeated cards**: Settings has 4-6 card-styled sections depending on role; Rules has 3; Group
settings has 5. None of these are literal duplicates of the same content — they are genuinely
distinct responsibilities, which is why E06 preserves all of them (see
`ADMIN_CAPABILITY_PRESERVATION.md`) rather than deleting any.

**Validation feedback**: Rules shows errors/warnings for the *currently saved* configuration on
every page load (not what's in the form) — see Finding F1 below. Group/Rules mutation forms show
inline error text next to the submit action (`useActionState`), not per-field.

**Permission-dependent controls**: `isAdmin` (`OWNER`/`ADMIN`) gates Season administration and
Advanced tools; `isOwner` (`OWNER` only) gates AI Advisor, Machine principals, and the danger zone;
`canMutate` (passed into `GroupSettingsClient`, derived from org mutation role + per-group access)
gates every group mutation control.

**Empty states**: "No coaches or viewers have explicit group access yet", "No rotation paths. Add
paths to enable...", "No players in this group yet.", "No movement paths configured..." — all
real, distinct, honest empty-state copy already in production.

**Destructive operations**: group deactivation (`deactivateGroupAction`, with a native
`confirm()`), organisation suspend/delete (also native `confirm()`, double-confirmed for delete).

## B. Workflow ownership matrix (verified, expanded from the brief's starting table)

| Capability | Production owner | Server Action / route | Required role |
|---|---|---|---|
| Organisation details edit | Organisation Settings (`org-settings-client.tsx`) | `updateOrganisationAction` | mutation role (`OWNER`/`ADMIN`/`COACH`) |
| Season administration | Settings / Season (`season-administration-section.tsx`) | season actions | `isAdmin` (`OWNER`/`ADMIN`) |
| Rules configuration | Rules (`rules-form.tsx`) | `saveRulesAction` | mutation role |
| Rule import/export | Rules API (`/api/rules`) | `GET`/`POST /api/rules` | export: any authenticated member; import: mutation role |
| Rotation path creation | Rules (`rotation-path-create-form.tsx`) | `createRotationPathAction` | mutation role + `requireTeamGroupAccess` on both teams |
| Rotation path lifecycle (edit/toggle/delete) | Rules (`rotation-path-card.tsx`) | `updateRotationPathAction`/`toggleRotationPathActiveAction`/`deleteRotationPathAction` | mutation role + `requireTeamGroupAccess` on both teams |
| Group creation | Groups (`groups/new`) | `createGroupAction` | mutation role |
| Group details edit | Group Settings | `updateGroupAction` | mutation role |
| Group deactivation | Group Settings (danger zone) | `deactivateGroupAction` | mutation role |
| Group access add/remove | Group Settings | `addGroupAccessAction`/`removeGroupAccessAction` | mutation role **and** `requireGroupMutationRole` (`GROUP_COACH` on that group, or org `OWNER`/`ADMIN` bypass) |
| Player-group membership | Group Settings | `addPlayerToGroupAction`/`removePlayerFromGroupAction`/`transferPlayerAction` | mutation role + `requireGroupMutationRole` |
| Group movement paths | Group Settings | `createGroupMovementPathAction`/`(de)activateGroupMovementPathAction` | mutation role |
| Machine principals | Organisation Settings | principal actions | `isOwner` only |
| AI Advisor configuration | Organisation Settings | `getAiAdvisorSettingsAction` + advisor actions | `isOwner` only |
| Organisation suspension/deletion | Organisation Settings (danger zone) | `suspendOrganisationAction`/`deleteOrganisationAction` | `isOwner` only |

**Correction to the brief's starting matrix**: group access mutation requires not just the org
mutation role but *also* `GROUP_COACH` access to that specific group (or an org `OWNER`/`ADMIN`
bypass) — an org-level `COACH` with only `GROUP_VIEWER` (or no access at all) on a group cannot
add/remove that group's access, create a movement path for it, or manage its player pool, even
though they can mutate elsewhere in the organisation. E06-GROUP-ACCESS's "read-only" preview role
demonstrates exactly this case.

## C. Permission enforcement (`src/lib/auth/actor-context.ts`, `prisma/schema.prisma`)

- `OrganisationRole`: `OWNER`, `ADMIN`, `COACH`, `VIEWER`, `SUPPORT`.
- `MUTATION_ROLES = [OWNER, ADMIN, COACH]` — `VIEWER`/`SUPPORT` can never mutate anything.
- `ADMIN_ROLES = [OWNER, ADMIN]` — bypass every per-group/per-team access check.
- `OWNER_ROLES = [OWNER]` — gates AI Advisor, machine principals, suspend/delete only.
- `GroupAccessRole`: `GROUP_COACH`, `GROUP_VIEWER` — a *separate* per-group grant, not an
  organisation role. `requireGroupMutationRoleFromContext`/`requireGroupMutationRole`: `OWNER`/
  `ADMIN` bypass; every other role requires an actual `GROUP_COACH` row for that group —
  `GROUP_VIEWER` (or no access) is read-only, matching `docs/agents/security-privacy-and-tenancy.md`'s
  documented group-scoped authorization rule.
- A page rendering a mutation form is **not** proof the viewer can submit it — `saveRulesAction`,
  `createRotationPathAction`, `addGroupAccessAction`, etc. all independently re-check role and
  (for groups/teams) group access server-side. E06 never infers "visible ⇒ actionable".

## D. Form behaviour

| Form | Required | Optional | Validated client-side? | Validated server-side? |
|---|---|---|---|---|
| Rules (`saveRulesAction`) | `minDaysBetweenAnyMatches`, `warningThreshold` (both via `readRequiredInteger`: integer ≥ 0) | — | No — defaults rendered via `<input defaultValue>`, no live feedback | Only non-negativity; `validateRuleConfig()` (warnings/errors) is **never called by the save path** |
| Rotation path create | `fromTeamId`, `toTeamId`, `role` | `purpose`, `priority`, counts, `cooldownRounds`, double-load fields | No | Yes — required fields, distinct teams, canonical role set, team existence + group access, duplicate (`fromTeamId`+`toTeamId`+`role`) check |
| Rules import (`POST /api/rules`) | — | — | No | `validateImportedRuleConfig()` — see Finding F2 |

**Finding F1 (disclosed, not fixed)**: the Rules page's validation banner
(`validateRuleConfig(rules)` at `rules/page.tsx:30`) runs against the rules *already saved to the
database*, not the values currently in the form. A coach can type an invalid value, see no error
until after submitting, and even then the banner reflects the post-save state, not the attempted
one. `saveRulesAction` itself only checks non-negativity (`readRequiredInteger`), never calling
`validateRuleConfig`, so a high-but-valid spacing value (e.g. 10 days) saves silently with no
warning shown anywhere in the save flow. E06-RULES-VALID/EDGE run `validateRuleConfig()` against
the form's *live* draft instead — a genuine, disclosed improvement in **candidate** behaviour,
not a production fix (`ADMIN_CAPABILITY_PRESERVATION.md` records this as directional only).

**Finding F2 (disclosed, filed, not fixed — see `BLOCKERS.md`)**: `GET /api/rules` exports
`{ exportedAt, version, rules: { name, minDaysBetweenAnyMatches, warningThreshold, ... } }`.
`POST /api/rules` passes the submitted root object straight into `validateImportedRuleConfig()`,
which requires `name`/`minDaysBetweenAnyMatches`/`warningThreshold` at the **root**. A file
exported by production's own Export button fails production's own Import validation with
`import_name_missing` (and the two field-type errors) because those fields are nested under
`rules`, not at the root. Confirmed by direct source reading and by a unit test
(`e06-fixture-data.test.ts`) that feeds the real export shape into the real
`validateImportedRuleConfig()` and asserts it fails.

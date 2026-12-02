# Gate E W6 (E06) — administrative capability preservation

Every existing Settings/Rules/Group-administration capability, whether or not E06 reproduces it
as a working control. A capability remaining only in its existing production route is not a
regression — E06 discloses that explicitly rather than reimplementing or deleting it.

| Capability | Production route | Production action | Required role | Candidate representation | Directly actionable in E06 | Directional only | Gap |
|---|---|---|---|---|---|---|---|
| Organisation details edit | `/o/[orgSlug]/settings` | `updateOrganisationAction` | mutation role | Not represented | No | — | Out of register scope |
| Season administration | `/o/[orgSlug]/settings` | season actions | OWNER/ADMIN | Named reference only | No | Yes | Register scopes this wave to Settings discovery/Rules/Group access |
| App installation (PWA) | `/o/[orgSlug]/settings` | n/a | any member | Named reference only | No | Yes | Needs a real browser/PWA context |
| Advanced tools (Simulation/Workbench/Evidence rebuild) | `/o/[orgSlug]/simulation`, `/workbench`, `/evidence-rebuild` | respective | OWNER/ADMIN | Named references only | No | Yes | Each needs real organisation data |
| AI Advisor configuration | `/o/[orgSlug]/settings` | advisor actions | OWNER | Named reference only, no credential | No | Yes | ADR-0148 credential boundary — never reproduced with fixture data |
| Machine principals | `/o/[orgSlug]/settings` | principal actions | OWNER | Named reference only, no credential | No | Yes | Same as above |
| Organisation suspension | `/o/[orgSlug]/settings` | `suspendOrganisationAction` | OWNER | Rendered, disabled | No | Yes | Never executable in UI Lab |
| Organisation deletion | `/o/[orgSlug]/settings` | `deleteOrganisationAction` | OWNER | Rendered, disabled | No | Yes | Never executable in UI Lab |
| Rules configuration (spacing/threshold) | `/o/[orgSlug]/rules` | `saveRulesAction` | mutation role | Full local Save/Cancel with real `validateRuleConfig()` | **Yes (local)** | — | Production save itself doesn't call `validateRuleConfig` (F1, disclosed in `CURRENT_STATE_AUDIT.md`) |
| Rule export | `/api/rules` (GET) | — | any member | Shown as pasteable JSON in RULES-EDGE scenario E | **Yes (local, read-only)** | — | — |
| Rule import | `/api/rules` (POST) | — | mutation role | Local validation only, never POSTs | **Yes (local, validation only)** | — | Production contract mismatch disclosed, filed (see `BLOCKERS.md`) |
| Rotation path creation | `/o/[orgSlug]/rules` | `createRotationPathAction` | mutation role + team group access | Full local create with real required-field/duplicate/role checks | **Yes (local)** | — | Team-existence/group-access server checks not reproducible against synthetic ids |
| Rotation path edit/toggle/delete | `/o/[orgSlug]/rules` | respective actions | mutation role + team group access | Not represented (listing only) | No | Yes | Register scopes RULES-VALID to creation + listing |
| Group creation | `/o/[orgSlug]/groups/new` | `createGroupAction` | mutation role | Named reference only | No | Yes | Needs a real organisation to attach to |
| Group details edit | `/o/[orgSlug]/groups/[slug]/settings` | `updateGroupAction` | mutation role | Named reference only | No | Yes | Register scopes GROUP-ACCESS to access management |
| Group access add/remove | `/o/[orgSlug]/groups/[slug]/settings` | `addGroupAccessAction`/`removeGroupAccessAction` | mutation role + `GROUP_COACH` on that group | Full local add/remove with canonical roles | **Yes (local)** | — | — |
| Player-group membership | `/o/[orgSlug]/groups/[slug]/settings` | `addPlayerToGroupAction`/etc. | mutation role + group access | Named reference only | No | Yes | Register scopes this wave to access, not membership |
| Group movement paths | `/o/[orgSlug]/groups/[slug]/settings` | `createGroupMovementPathAction`/etc. | mutation role | Named reference only | No | Yes | Distinct from rotation paths (teams, not groups) — not conflated here |
| Group deactivation | `/o/[orgSlug]/groups/[slug]/settings` | `deactivateGroupAction` | mutation role | Named reference only | No | Yes | No fake enabled deactivate control |

No capability above was removed to simplify the candidate interface — every row still names its
real production route and action.

# Gate E W6 (E06) — wave scope

## In scope

- `src/app/dev/ui-lab/gate-e/e06-administration/**` — four candidates sharing one fixture family.
- Narrow Gate E index fix: adding the missing E05 link and the new E06 link, removing stale
  "E05/E06/E08 remain deferred" language for the two waves this and the prior wave actually ship.
- `docs/ui-lab/gate-e-w6-candidates/**`.
- Unit/component tests under the candidate tree; `e2e/ui-lab-gate-e.spec.ts` extensions;
  `scripts/ui-lab-visual-review.mjs` scenario registration (targeted capture only).

## Out of scope (not touched)

- Production Settings/Rules/Groups routes, components, or Server Actions.
- `src/lib/rules/validate-rules.ts`, `src/lib/rules/get-rules.ts` — read and reused, never edited.
- `src/lib/auth/actor-context.ts`, `src/lib/auth/group-context.ts` — read, never edited.
- `prisma/schema.prisma` — no migration.
- Any real credential, real API call, or real import/export round trip.
- Global navigation, global styling, CI/deployment workflows, repository rulesets.

## Candidates

| ID | Route | Purpose |
|---|---|---|
| `GATE-E-W6-E06-SETTINGS` | `/dev/ui-lab/gate-e/e06-administration/settings` | Administrative entry and role-aware discovery |
| `GATE-E-W6-E06-RULES-VALID` | `/dev/ui-lab/gate-e/e06-administration/rules-valid` | Valid rules and rotation-path configuration |
| `GATE-E-W6-E06-RULES-EDGE` | `/dev/ui-lab/gate-e/e06-administration/rules-edge` | Form validation, warnings, and invalid states |
| `GATE-E-W6-E06-GROUP-ACCESS` | `/dev/ui-lab/gate-e/e06-administration/group-access` | Group administration and access management |

All four are `CANDIDATE`, authority `UI_LAB_DESIGN_REFERENCE_ONLY`, pending owner review. None
approved, none merged, none self-approved. E08 remains deferred.

## Known limitations (see `BLOCKERS.md` for the full disclosure)

- The Rules import/export root-field contract mismatch (production defect) is demonstrated
  honestly, not worked around, and is filed as a GitHub issue rather than fixed here.
- Season administration, App installation, Advanced tools, AI Advisor, and Machine principals are
  referenced in `E06-SETTINGS` as named, non-interactive discovery rows, not reproduced as working
  forms — the official register row scopes this wave to Settings discovery, Rules, and Group
  access.

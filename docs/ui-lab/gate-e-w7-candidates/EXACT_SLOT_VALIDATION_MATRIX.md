# Gate E W7 (E08) — Exact-slot validation matrix

All canonical calls live in `src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-validation.ts`
and are imported, never copied, from `src/domain/positions/`.

| Canonical function | Called where | Purpose in E08 |
|---|---|---|
| `deriveExactTargetRole(roleType, gridX, gridY)` | Once per formation slot, to build `requiredSlots`. | Converts real grid geometry into the exact target role a slot requires. A `FREE` slot (or every slot in `NO_EXACT_CONTEXT_SLOTS`) derives `null` and is excluded as deliberate manual-only — never an error. PR #867 remediation (E08-R3): a non-`FREE` slot that *also* derives `null` (contradictory roleType/geometry, or an out-of-range coordinate) is now reported individually via `invalidFormationSlotIds`/`INVALID_FORMATION_SLOT_GEOMETRY`, never silently excluded alongside genuine `FREE` slots the way it was before. |
| `classifyExactSuitability(declaredPositions, target)` | Per protected-assignment slot (now genuinely validated, not just displayed — see below) and per unresolved slot (to show the strongest non-eligible contender, for honest disclosure only). | Never promotes a `DEVELOPMENTAL`/`UNSUPPORTED` tier to an automatic assignment. PR #867 remediation (E08-R1): for a protected slot, an `UNSUPPORTED` result without the fixture's own `positionalOverrideConfirmed` evidence is now a blocking `PROTECTED_ASSIGNMENT_UNSUPPORTED_POSITION` issue, not merely a displayed tier. |
| `matchSlotsToCandidates(openSlots, candidates, {seed})` | Once per validation call, over every open (non-protected) required slot and every eligible candidate. | The single simultaneous-coverage authority — guarantees no candidate fills two slots and no slot is "covered" by a candidate who isn't automatically eligible for it. |
| `computeExactFormationCoverage(slots, players)` | `E08-PROVIDER-FAILURE` only, over the *existing* protected assignments (no proposal). | Shows deterministic coverage facts that remain true regardless of provider state. |

## Required proofs and where they live

| Required proof (sections 6/20) | Evidence |
|---|---|
| Canonical 24-code vocabulary, unsided source-role support | The fixture squad covers `GK`, `CB`, `CM`, `W`, `LW`, `RW`, `ST`, same-side `RB`, a secondary-position candidate (`P09`), an unsupported string (`P11`) — see `DATA_TRUTH_AND_FIXTURES.md`. |
| `CM` never gains automatic winger eligibility | `e08-validation.test.ts` "CM-only suitability never becomes automatic winger eligibility"; `below-threshold-winger` invalid scenario. |
| `DEVELOPMENTAL`/`UNSUPPORTED` never automatically eligible | Same test; "an unsupported/unknown declared position never becomes automatically eligible for any exact slot" (`P11`, all six target roles). |
| `FREE` never an automatic target | `no-formation-context` invalid scenario (`NO_EXACT_CONTEXT_SLOTS`); `NO_EXACT_FORMATION_CONTEXT` blocking issue. |
| Contradictory/missing geometry rejected, not guessed | The all-FREE case: `requiredSlots.length === 0` while `match.slots.length > 0` is detected explicitly (`NO_EXACT_FORMATION_CONTEXT`), mirroring `computeExactFormationCoverage()`'s own `exactSlots.length > 0` guard. The partial case (PR #867 remediation, E08-R3): one contradictory/out-of-range slot among otherwise-valid ones is reported via its own `INVALID_FORMATION_SLOT_GEOMETRY` issue and `invalidFormationSlotIds` — `e08-validation.test.ts`'s "E08-R3" describe block proves six valid slots plus one invalid one can never reach `VALID_ALTERNATIVE`. Duplicate slot ids are rejected via `DUPLICATE_FORMATION_SLOT_ID`. |
| One player cannot fill two slots | `e08-validation.test.ts` "never fills two slots with the same player (matcher-level 1:1 guarantee)" — asserts the `resolvedPlayerRef` set has no duplicates; `matchSlotsToCandidates()`'s own bipartite matching makes this structurally true, not merely untested. |
| Maximum matching preserves simultaneous feasibility; unfilled required slots stay visible | `E08ExactSlotValidation`'s pitch + per-slot `<details>` list renders every slot, resolved or not; an unresolved slot's `<details>` defaults `open` so it is never hidden behind a closed disclosure. |
| Guest lacking information is unresolved, not invented | `P13` (`primaryPosition: null`) — `classifyExactSuitability()` on a `null` primary position returns score 0/`UNSUPPORTED` through the same code path as any other player, never a special-cased guess. |

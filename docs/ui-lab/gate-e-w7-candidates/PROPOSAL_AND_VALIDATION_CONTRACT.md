# Gate E W7 (E08) — Proposal and validation contract

Source: `src/app/dev/ui-lab/gate-e/e08-squad-proposal/shared/e08-fixture-types.ts` (types) and
`e08-validation.ts` (pipeline). Fixture-local only — never imported by production code, never a
replacement for `src/lib/ai/contracts.ts`'s `advisorResponseSchema`.

## Separation of concerns (section 5)

1. **Proposal** — `SquadProposalPayload`/`ProposedPlayerIntention`. Advisory. Unsided role
   intentions, rationale, evidence, inclusion/alternative requests. Never a real assignment.
2. **Canonical eligibility** — real/real-equivalent match-specific rules (availability, same-round
   conflict, rotation path / core team, squad membership). See `ELIGIBILITY_AUTHORITY_MATRIX.md`.
3. **Exact-slot suitability** — `deriveExactTargetRole()` + `classifyExactSuitability()` +
   `matchSlotsToCandidates()`, the real canonical functions, never re-implemented.
4. **Coach decision** — `validateSquadProposal()` never writes anything; the UI's "Apply proposal"
   control is permanently disabled with an explanation (section 8/18).

## Pipeline (L1–L6, section 7)

`validateSquadProposal(match, proposal)`:

- **Context check** — a `matchRef` mismatch returns `UNVERIFIABLE` immediately; nothing else runs.
- **Staleness check** — `inputFingerprint` vs. `computeFixtureFingerprint(match)`; a mismatch forces
  disposition `STALE` after the rest of the pipeline still runs (so the UI can show *why* it's
  stale, never hiding information, per section 10's "reflected honestly").
- **L1 structure** — unknown player reference, duplicate reference, missing required field, and an
  `ALTERNATIVE_TO` naming a protected assignment are all rejected per-intention (`rejectedIntentions`)
  or raised as blocking (`DUPLICATE_PROPOSED_PLAYER`, `PROTECTED_ASSIGNMENT_VIOLATION`). Missing
  evidence/rationale is a warning, never blocking.
- **L2 match eligibility** — availability, same-round conflict (League), then context-specific
  eligibility (`leagueEligibility()` / `eventEligibility()`).
- **L3/L4 exact suitability + simultaneous coverage** — `deriveExactTargetRole()` over every slot;
  protected slots are excluded from the open set and never re-matched; the remaining open slots and
  the eligible candidate pool go through `matchSlotsToCandidates()` exactly once. An unresolved
  required slot is always `NO_ELIGIBLE_CANDIDATE_FOR_SLOT` (blocking) — never silently left out of
  the disposition.
- **L5 planning integrity** — `PLANNING_BOUNDARY_CLOSED` when `match.editable` is false. Goalkeeper
  coverage and squad-size integrity are not modelled as a separate parallel system — a required GK
  slot left unresolved already surfaces as the same `NO_ELIGIBLE_CANDIDATE_FOR_SLOT` blocking issue
  (consistent with `computeExactFormationCoverage()`'s own design, which this module mirrors for
  the same reason: one coverage authority, not two).
- **L6 disposition** — `UNVERIFIABLE` → `STALE` → `INVALID_ALTERNATIVE` (any blocking issue) →
  `INCOMPLETE_ALTERNATIVE` (any warning, no blocking issue) → `VALID_ALTERNATIVE`.

## Untrusted provider claims (section 12/13)

`claimedEligible`, `claimedExactSlotId`, `claimedReadyToApply`, and `claimedFormationCoverage` are
declared on `ProposedPlayerIntention` and **never read** anywhere in `e08-validation.ts` — grep
confirms the only references are the field declarations themselves and the fixture/test files that
set them to adversarial values. `e08-validation.test.ts`'s "ignores untrusted provider claims
entirely" test asserts identical output with and without them set.

## Original suggestion vs. resolved outcome (section 15)

Each `SlotValidationResult` carries `proposedPlayerRef` (the player the proposal named for a role,
when resolvable) separately from `resolvedPlayerRef` (what the matcher actually assigned). A
proposed player not assigned anywhere appears in `benchedProposedPlayerRefs` and renders as an
explicit, non-blocking disclosure ("eligible, but not automatically assigned") rather than being
silently dropped.

# Gate E W7 (E08) — Interaction and state audit

## Every enabled control

| Control | Where | Effect |
|---|---|---|
| League/Event context switch | `VALID`, `EXISTING`, `PROVIDER-FAILURE` | Rebuilds the match/proposal from the fixture builders for that context; re-validates immediately. |
| Scenario `<select>` | `INVALID` | Switches the active one of ten `InvalidScenario` fixtures; re-validates immediately. |
| Alternative `<select>` | `EXISTING` | Switches between the addition and rejected-alternative proposal over the same existing plan. |
| Simulated provider state `<select>` | `PROVIDER-FAILURE` | Switches between five deterministic failure presentations; never calls a provider. |
| Per-slot `<details>`/`<summary>` | shared `E08ExactSlotValidation` | Native disclosure — keyboard-operable by construction, defaults open for any unresolved slot. |
| "Apply proposal" button | shared `E08DecisionReview` | Permanently `disabled`/`aria-disabled`, with a `title` and adjacent text explaining why. |

Every one of these is backed by real component state or a pure recomputation from fixture data —
none is a static mock that only looks interactive.

## No stale validation (the stale-state rule, section 18)

`E08ValidView`/`E08InvalidView`/`E08ExistingView`/`E08ProviderFailureView` never store a
`ProposalValidationOutcome` in `useState`. Each view computes
`const outcome = useMemo(() => validateSquadProposal(match, proposal), [match, proposal])`
directly from the *current* `match`/`proposal` on every render. Changing any material input
(context, scenario, alternative) changes `match`/`proposal` identity, which recomputes `outcome`
synchronously — there is no code path where a previous outcome can outlive the draft it described,
avoiding the exact class of bug E06-R2 (PR #866 remediation round) found in that wave's mutable
save-state design.

## No production mutation (verified, not only claimed)

- No file under `e08-squad-proposal/` imports a Server Action, a Prisma client, or `db`.
- `e2e/ui-lab-gate-e.spec.ts`'s E08 suite intercepts every `POST` request carrying a `next-action`
  header and every `/api/ai/` request across all four candidates and asserts both lists are empty.
- `validateSquadProposal()` is a pure function: `(FixtureMatchContext, SquadProposalPayload) =>
  ProposalValidationOutcome`, no side effects, verified directly by 117 Vitest node tests with no
  mocks (39 after the independent-review fixes; +53 from the Round 3 remediation, E08-R1 through
  E08-R6; +25 from the Round 4 remediation, E08-R7 through E08-R10 — see `REVIEW_RECORD.md`). Also
  verified never to throw on a malformed existing-assignment graph (Round 4, E08-R9) — tested
  explicitly with `expect(() => validateSquadProposal(...)).not.toThrow()`, not merely asserted by
  absence of a crash.

## Browser Back / direct load

Every E08 route is a plain Next.js page with component-local `useState` (context, scenario,
alternative, provider status) — none of it is URL-backed. A direct load of any route always starts
at that view's documented default (League context; the first invalid scenario; the addition
alternative; the `UNAVAILABLE` provider state) and browser Back simply navigates away, exactly like
E06-GROUP-ACCESS's "group tab is local state, not URL-backed — honestly, not claimed otherwise"
precedent. No test in this wave claims otherwise.

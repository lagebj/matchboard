# Gate E W7 (E08) — Visual vs. current

E08 has no production precedent to screenshot against — there is no existing "structured squad
proposal" surface anywhere in the product (the register row's own status is `Needs golden`,
`DIRECTIONAL_ONLY`). This compares the candidate against the closest existing Event/League planning
patterns described in `CURRENT_STATE_AUDIT.md`, the same honest "no baseline capability" framing
E06 used for its own administrative surfaces.

| Dimension | Existing Event/League planning patterns | E08 candidate |
|---|---|---|
| Context identification | Each surface (Event detail, Round Board) is reached already inside its own context; context is implicit. | `E08ContextHeader` makes context, match, team, formation, and planning state explicit on every screen, since E08 must represent either context from one shared component. |
| Proposal visibility | No proposal concept exists today. | A single `E08ProposalSummary` card states the disposition and four counts up front, before any detail. |
| Duplicated squad summaries | Event squad generation and League Round Board each render one full board. | E08 renders the pitch once per state; `EXISTING` adds one short "before" summary line rather than a second full board (section 10). |
| Placement of blocking issues | Event/League validation messages (`event-validation.ts`, `compute-plan-integrity.ts`) surface as warning lists near the relevant squad. | `E08IssueList` renders blocking issues immediately below the summary, before proposed changes or slot detail — the coach sees "can I trust this" before "what does it suggest." |
| Exact-slot inspection | The Tactics panel/Formations builder lets a coach place players on a pitch; no per-slot suitability explanation exists today. | Every slot's `<details>` discloses its tier and why it is or isn't automatically eligible, on demand. |
| Coach decision control | Existing surfaces mutate directly (Save/Commit buttons). | `E08DecisionReview`'s "Apply proposal" is permanently disabled with an explanation — the only mutation surface in this wave is the real, unmodified production workflow. |
| Mobile usability | Verified via the standard three widths. | Confirmed: 390px (all four routes) and 1440px desktop have zero `document.documentElement.scrollWidth` overflow (Playwright, this wave). A dedicated 320px check was not added — E08's layout is a single column of `Surface` cards at all widths (no dense multi-column grid like E01/E04's), so 390px is the binding constraint; this is a disclosed scope reduction, not an oversight. |
| Evidence disclosure | N/A. | Native `<details>`/`<summary>` — keyboard-operable by the browser itself, not a custom component. |
| Provider-failure presentation | The real Assistant Coach fallback states (`src/components/.../advisor-panel-unavailable` family, Gate C C07) use calm, proportionate, non-dominating messaging. | E08's `PROVIDER-FAILURE` follows the same tone: a single `Surface variant="warning"` block, never a page-level error, never a retry loop against a real service. |

## Accessibility

- Non-colour-only status: every `StatusText` pairs a tone with text (`VALID_ALTERNATIVE`,
  `INVALID_ALTERNATIVE`, ...), never colour alone.
- Keyboard: every `<select>` and the native `<details>` disclosures are reachable and operable by
  default HTML semantics; verified directly in the Playwright suite (focus + Enter on a `<summary>`).
- No raw provider/database id is ever shown in the main UI — every visible identifier is either a
  real display name or an ephemeral fixture ref (`P01`, `M01`) consistent with the rest of the app's
  AI-reference convention.

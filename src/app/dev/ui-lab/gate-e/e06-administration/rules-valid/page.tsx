import { buildE06Fixture } from "../shared/e06-fixture-data";
import { E06PageShell, E06PreviewOnlyBanner } from "../shared/e06-page-shell";
import { E06RulesValidView } from "./e06-rules-valid-view";

const fixture = buildE06Fixture("GATE-E-W6-E06-RULES-VALID");

/**
 * `GATE-E-W6-E06-RULES-VALID` — valid configuration workflow. See mission brief §9.
 */
export default function E06RulesValidPage() {
  return (
    <E06PageShell label="Rules — valid configuration" fixture={fixture}>
      <E06PreviewOnlyBanner />
      <E06RulesValidView fixture={fixture} />
    </E06PageShell>
  );
}

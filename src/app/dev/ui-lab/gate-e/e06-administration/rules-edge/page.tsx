import { buildE06Fixture, emptyRotationPaths, invalidNumericRules, warningBothRules } from "../shared/e06-fixture-data";
import { E06PageShell, E06PreviewOnlyBanner } from "../shared/e06-page-shell";
import { E06RulesEdgeView } from "./e06-rules-edge-view";

const fixture = buildE06Fixture("GATE-E-W6-E06-RULES-EDGE");
const emptyPathsFixture = { ...fixture, rotationPaths: emptyRotationPaths };

/**
 * `GATE-E-W6-E06-RULES-EDGE` — invalid and warning states. See mission brief §10.
 */
export default function E06RulesEdgePage() {
  return (
    <E06PageShell label="Rules — validation and edge states" fixture={fixture}>
      <E06PreviewOnlyBanner>
        Every scenario below runs the real canonical validators against local state only. Nothing is saved, imported, or sent to any API.
      </E06PreviewOnlyBanner>
      <E06RulesEdgeView
        fixture={fixture}
        invalidNumeric={invalidNumericRules}
        warning={warningBothRules}
        emptyPathsFixture={emptyPathsFixture}
      />
    </E06PageShell>
  );
}

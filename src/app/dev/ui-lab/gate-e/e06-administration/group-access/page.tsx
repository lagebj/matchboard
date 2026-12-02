import { buildE06Fixture } from "../shared/e06-fixture-data";
import { E06PageShell, E06PreviewOnlyBanner } from "../shared/e06-page-shell";
import { E06GroupAccessView } from "./e06-group-access-view";

const fixture = buildE06Fixture("GATE-E-W6-E06-GROUP-ACCESS");

/**
 * `GATE-E-W6-E06-GROUP-ACCESS` — group administration. See mission brief §11.
 */
export default function E06GroupAccessPage() {
  return (
    <E06PageShell label="Group access administration" fixture={fixture}>
      <E06PreviewOnlyBanner />
      <E06GroupAccessView fixture={fixture} />
    </E06PageShell>
  );
}

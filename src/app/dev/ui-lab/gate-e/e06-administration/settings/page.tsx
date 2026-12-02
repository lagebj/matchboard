import { buildE06Fixture } from "../shared/e06-fixture-data";
import { E06PageShell, E06PreviewOnlyBanner } from "../shared/e06-page-shell";
import { E06SettingsView } from "./e06-settings-view";

const fixture = buildE06Fixture("GATE-E-W6-E06-SETTINGS");

/**
 * `GATE-E-W6-E06-SETTINGS` — administrative entry point. See mission brief §8.
 */
export default function E06SettingsPage() {
  return (
    <E06PageShell label="Administrative entry point" fixture={fixture}>
      <E06PreviewOnlyBanner>
        Role preview below is synthetic — it changes which sections render, nothing else. No authentication or session exists here.
      </E06PreviewOnlyBanner>
      <E06SettingsView fixture={fixture} />
    </E06PageShell>
  );
}

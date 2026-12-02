import { Surface } from "@/components/ui/surface";
import { e05Fixture, focuses } from "../shared/e05-fixture-data";
import { E05PageShell } from "../shared/e05-page-shell";
import { E05IdentityHeader } from "../shared/e05-identity-header";
import { E05FocusPanel } from "../shared/e05-focus-panel";

/**
 * `GATE-E-W5-E05-FOCUS` — "What is this team working on, what needs attention, and how can I
 * manage the current focus?" (mission brief §8). Active focuses are reachable immediately,
 * directly under the stable identity region — no 7-card metric strip, no duplicated header
 * content in between.
 */
export default function E05FocusPage() {
  return (
    <E05PageShell label="Team Focus task" fixture={e05Fixture}>
      <div className="flex min-w-0 flex-col gap-6">
        <E05IdentityHeader fixture={e05Fixture} activeTask="focus" />
        <Surface variant="default" padding="lg">
          <E05FocusPanel initialFocuses={focuses} referenceTime={e05Fixture.identity.fixedDateTimeUtc} />
        </Surface>
      </div>
    </E05PageShell>
  );
}

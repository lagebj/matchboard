import { Surface } from "@/components/ui/surface";
import { e05Fixture, movements } from "../shared/e05-fixture-data";
import { E05PageShell } from "../shared/e05-page-shell";
import { E05IdentityHeader } from "../shared/e05-identity-header";
import { E05MovementList } from "../shared/e05-movement-list";

/**
 * `GATE-E-W5-E05-MOVEMENT` — "Who moved, in which direction, for what reason, and which
 * movement decisions need separate attention?" (mission brief §9). Recorded movement only —
 * Possible movement (the candidate-engine tab) remains a separate, named reference, never
 * merged into this list.
 */
export default function E05MovementPage() {
  return (
    <E05PageShell label="Player Movement task" fixture={e05Fixture}>
      <div className="flex min-w-0 flex-col gap-6">
        <E05IdentityHeader fixture={e05Fixture} activeTask="movement" />
        <Surface variant="default" padding="lg">
          <E05MovementList teamName={e05Fixture.team.teamName} movements={movements} />
        </Surface>
      </div>
    </E05PageShell>
  );
}

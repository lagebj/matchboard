import { Surface } from "@/components/ui/surface";
import { e05Fixture, historyRounds, movements } from "../shared/e05-fixture-data";
import { E05PageShell } from "../shared/e05-page-shell";
import { E05IdentityHeader } from "../shared/e05-identity-header";
import { E05HistoryList } from "../shared/e05-history-list";

/**
 * `GATE-E-W5-E05-HISTORY` — "What happened across previous rounds, and how can I inspect a
 * specific round without losing the team context?" (mission brief §10). Each round's detail
 * disclosure is local to this page — no synthetic fixture id is linked into the real
 * `/rounds/{id}` production route.
 */
export default function E05HistoryPage() {
  return (
    <E05PageShell label="Historical round review" fixture={e05Fixture}>
      <div className="flex min-w-0 flex-col gap-6">
        <E05IdentityHeader fixture={e05Fixture} activeTask="history" />
        <Surface variant="default" padding="lg">
          <E05HistoryList
            teamName={e05Fixture.team.teamName}
            seasonLabel={e05Fixture.season.periodLabel}
            rounds={historyRounds}
            movements={movements}
          />
        </Surface>
      </div>
    </E05PageShell>
  );
}

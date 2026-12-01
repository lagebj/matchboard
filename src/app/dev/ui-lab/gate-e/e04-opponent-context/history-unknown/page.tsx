import { E04CandidatePage, resolveE04Panel, resolveE04OpenMatchId } from "../shared/e04-candidate-page";
import { MatchPreparationView } from "../shared/match-preparation-view";
import { OpponentDetailView } from "../shared/opponent-detail-view";
import { fixture } from "./fixtures";

const BASE_PATH = "/dev/ui-lab/gate-e/e04-opponent-context/history-unknown";

export default async function Page({ searchParams }: { searchParams: Promise<{ panel?: string | string[]; open?: string | string[] }> }) {
  const params = await searchParams;
  const panel = resolveE04Panel(params);
  const openMatchId = resolveE04OpenMatchId(params);

  return (
    <E04CandidatePage label="GATE-E-W4-E04-UNKNOWN" fixture={fixture}>
      {panel === "opponent-detail" ? (
        <OpponentDetailView fixture={fixture} basePath={BASE_PATH} openMatchId={openMatchId} />
      ) : (
        <MatchPreparationView fixture={fixture} basePath={BASE_PATH} />
      )}
    </E04CandidatePage>
  );
}

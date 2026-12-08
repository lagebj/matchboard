import Link from "next/link";
import { Surface } from "@/components/ui/surface";
import { SectionHeader } from "@/components/ui/section-header";
import type { QualitativeEvidenceLineageGroup, QualitativeEvidenceLineageObservationEntry } from "@/lib/evidence/qualitative-evidence-service";
import type { QualitativeEvidenceSourceType } from "@/generated/prisma/client";
import { matchHref } from "@/lib/touchline/presentation/player-detail-production-adapter";

/**
 * AU-D5 (Gate G) — adopts the `GATE-D-W1-D09-LINEAGE` / `GATE-D-W1-D09-AMBIGUOUS` design
 * direction (`docs/ui-lab/gate-d-w1-candidates/`) into production. Unlike the UI Lab candidate,
 * this is read-only: no Edit/Retract controls exist here (see AU-D5's own PR description for why
 * — no authorized mutation surface exists for a single observation; the real edit path is
 * resubmitting the originating debrief, which already supersedes via `recordDeterministicExtraction`
 * without this component's involvement).
 *
 * D09-AMBIGUOUS is adopted only as far as persisted facts support it: a failed extraction attempt
 * is never attributable to a specific player (`QualitativeEvidenceExtractionRun` has no player
 * field — only successful runs ever produce a `QualitativeEvidenceObservation`), so a fully
 * rejected submission that produced zero observations for every player never appears here for
 * anyone. What *is* shown, generically, is that a later attempt on an already-evidenced source
 * failed validation — never asserting why, since the real runner collapses every shape and
 * semantic rejection into the same `failureCode`.
 */

const SOURCE_TYPE_LABELS: Record<QualitativeEvidenceSourceType, string> = {
  POST_MATCH_DEBRIEF_WORKED: "Post-match debrief — what worked",
  POST_MATCH_DEBRIEF_NEEDS_ATTENTION: "Post-match debrief — needs attention",
  POST_MATCH_DEBRIEF_CHANGE: "Post-match debrief — change",
  POST_MATCH_DEBRIEF_OPPONENT: "Post-match debrief — opponent",
  POST_MATCH_DEBRIEF_OTHER: "Post-match debrief — other notes",
  POST_MATCH_TEAM_NOTE: "Post-match team note",
  TEAM_REFLECTION_NOTE: "Team reflection note",
  MATCH_NOTE: "Match note",
  QUICK_OBSERVATION: "Quick observation",
  OPPONENT_ENCOUNTER_TEXT: "Opponent encounter note",
  AI_CLARIFICATION: "Assistant Coach clarification",
};

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function ObservationEntryRow({ entry }: { entry: QualitativeEvidenceLineageObservationEntry }) {
  return (
    <li className={`rounded-md border px-3 py-2 text-sm ${entry.isActive ? "" : "opacity-60"}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          {entry.isActive ? "Active" : "Superseded"}
        </span>
        <span className="text-xs text-[var(--text-muted)]">{formatDate(entry.createdAt)}</span>
      </div>
      <p className={entry.isActive ? "" : "line-through"}>{entry.statement}</p>
      <span className="text-xs text-[var(--text-muted)]">
        {entry.explicitness === "TENTATIVE" ? "Tentative" : "Explicit"}
        {entry.supersededAt ? ` · superseded ${formatDate(entry.supersededAt)}` : ""}
      </span>
    </li>
  );
}

function LineageGroupCard({ group, orgSlug }: { group: QualitativeEvidenceLineageGroup; orgSlug: string }) {
  const { sourceContext } = group;
  return (
    <div className="rounded-md border p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          {SOURCE_TYPE_LABELS[group.sourceType]}
          {sourceContext ? ` · vs ${sourceContext.opponent} · ${formatDate(sourceContext.startsAt)}` : ""}
        </p>
        {sourceContext ? (
          <Link href={matchHref(sourceContext, orgSlug)} className="text-xs text-[var(--accent)] no-underline hover:underline">
            View match
          </Link>
        ) : null}
      </div>
      <ol className="mt-2 space-y-2">
        {group.observations.map((entry) => (
          <ObservationEntryRow key={entry.id} entry={entry} />
        ))}
      </ol>
      {!group.hasActiveObservation ? (
        <p className="mt-2 text-xs text-[var(--text-muted)]">No active evidence remains from this source.</p>
      ) : null}
      {group.hasUnresolvedFailedAttempt ? (
        <p className="mt-2 text-xs text-[var(--warning)]">
          A later update attempt for this source{" "}
          {group.latestUnresolvedFailedAttemptAt ? `(${formatDate(group.latestUnresolvedFailedAttemptAt)}) ` : ""}
          did not produce usable evidence. The evidence above is unaffected.
        </p>
      ) : null}
    </div>
  );
}

export function EvidenceLineageHistory({
  groups,
  historyTruncated,
  orgSlug,
}: {
  groups: QualitativeEvidenceLineageGroup[];
  historyTruncated: boolean;
  orgSlug: string;
}) {
  return (
    <Surface>
      <div className="p-4">
        <SectionHeader
          title="Evidence history"
          description="Previous extracted observation wording is retained when a newer extraction supersedes it. The original coach-submitted source is not shown here."
        />
        {groups.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--text-muted)]">No evidence history has been recorded for this player yet.</p>
        ) : (
          <div className="mt-3 flex flex-col gap-3">
            {groups.map((group) => (
              <LineageGroupCard key={`${group.sourceType}:${group.sourceId}`} group={group} orgSlug={orgSlug} />
            ))}
          </div>
        )}
        {historyTruncated ? (
          <p className="mt-3 text-xs text-[var(--text-muted)]">
            Older superseded history beyond the most recent window is not shown. Every currently active observation above is complete.
          </p>
        ) : null}
      </div>
    </Surface>
  );
}

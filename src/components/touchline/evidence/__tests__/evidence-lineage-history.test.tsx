import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EvidenceLineageHistory } from "../evidence-lineage-history";
import type { QualitativeEvidenceLineageGroup } from "@/lib/evidence/qualitative-evidence-service";

function group(overrides: Partial<QualitativeEvidenceLineageGroup>): QualitativeEvidenceLineageGroup {
  return {
    sourceType: "POST_MATCH_DEBRIEF_WORKED",
    sourceId: "debrief-1",
    observations: [],
    hasActiveObservation: false,
    hasUnresolvedFailedAttempt: false,
    latestUnresolvedFailedAttemptAt: null,
    ...overrides,
  };
}

describe("EvidenceLineageHistory", () => {
  it("renders an honest empty state when the player has no evidence history", () => {
    render(<EvidenceLineageHistory groups={[]} />);
    expect(screen.getByText(/No evidence history has been recorded for this player yet\./)).toBeInTheDocument();
  });

  it("labels the active entry and strikes through / dims superseded entries, with no Edit or Retract controls", () => {
    render(
      <EvidenceLineageHistory
        groups={[
          group({
            hasActiveObservation: true,
            observations: [
              {
                id: "obs-1",
                extractionRunId: "run-1",
                statement: "First read.",
                explicitness: "EXPLICIT",
                scope: "PLAYER",
                phase: "GENERAL",
                polarity: "WORKING",
                createdAt: new Date("2026-01-01T00:00:00Z"),
                runCreatedAt: new Date("2026-01-01T00:00:00Z"),
                isActive: false,
                supersededAt: new Date("2026-01-05T00:00:00Z"),
              },
              {
                id: "obs-2",
                extractionRunId: "run-2",
                statement: "Revised read.",
                explicitness: "TENTATIVE",
                scope: "PLAYER",
                phase: "GENERAL",
                polarity: "WORKING",
                createdAt: new Date("2026-01-05T00:00:00Z"),
                runCreatedAt: new Date("2026-01-05T00:00:00Z"),
                isActive: true,
                supersededAt: null,
              },
            ],
          }),
        ]}
      />,
    );

    expect(screen.getByText("First read.")).toHaveClass("line-through");
    expect(screen.getByText("Revised read.")).not.toHaveClass("line-through");
    expect(screen.getAllByText("Active")).toHaveLength(1);
    expect(screen.getAllByText("Superseded")).toHaveLength(1);
    expect(screen.queryByText(/^Edit$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Retract$/)).not.toBeInTheDocument();
  });

  it("shows a factual, non-attributing note when a later extraction on the source failed, without hiding active evidence", () => {
    render(
      <EvidenceLineageHistory
        groups={[
          group({
            hasActiveObservation: true,
            hasUnresolvedFailedAttempt: true,
            latestUnresolvedFailedAttemptAt: new Date("2026-02-01T00:00:00Z"),
            observations: [
              {
                id: "obs-1",
                extractionRunId: "run-1",
                statement: "Still active.",
                explicitness: "EXPLICIT",
                scope: "PLAYER",
                phase: "GENERAL",
                polarity: "WORKING",
                createdAt: new Date("2026-01-01T00:00:00Z"),
                runCreatedAt: new Date("2026-01-01T00:00:00Z"),
                isActive: true,
                supersededAt: null,
              },
            ],
          }),
        ]}
      />,
    );

    expect(screen.getByText("Still active.")).toBeInTheDocument();
    expect(screen.getByText(/did not produce usable evidence/)).toBeInTheDocument();
    expect(screen.queryByText(/ambiguous/i)).not.toBeInTheDocument();
  });

  it("shows a factual retraction note when the latest successful run left no active observation", () => {
    render(
      <EvidenceLineageHistory
        groups={[
          group({
            hasActiveObservation: false,
            observations: [
              {
                id: "obs-1",
                extractionRunId: "run-1",
                statement: "Retracted claim.",
                explicitness: "EXPLICIT",
                scope: "PLAYER",
                phase: "GENERAL",
                polarity: "WORKING",
                createdAt: new Date("2026-01-01T00:00:00Z"),
                runCreatedAt: new Date("2026-01-01T00:00:00Z"),
                isActive: false,
                supersededAt: new Date("2026-01-05T00:00:00Z"),
              },
            ],
          }),
        ]}
      />,
    );

    expect(screen.getByText("Retracted claim.")).toHaveClass("line-through");
    expect(screen.getByText(/No active evidence remains from this source\./)).toBeInTheDocument();
  });
});

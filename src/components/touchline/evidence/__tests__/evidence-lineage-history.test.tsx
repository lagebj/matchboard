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
    sourceContext: null,
    ...overrides,
  };
}

describe("EvidenceLineageHistory", () => {
  it("renders an honest empty state when the player has no evidence history", () => {
    render(<EvidenceLineageHistory groups={[]} historyTruncated={false} orgSlug="demo" />);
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
        historyTruncated={false}
        orgSlug="demo"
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
        historyTruncated={false}
        orgSlug="demo"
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
        historyTruncated={false}
        orgSlug="demo"
      />,
    );

    expect(screen.getByText("Retracted claim.")).toHaveClass("line-through");
    expect(screen.getByText(/No active evidence remains from this source\./)).toBeInTheDocument();
  });

  it("shows the opponent, date, and a link to the match when the source is linked to a League match", () => {
    render(
      <EvidenceLineageHistory
        groups={[
          group({
            hasActiveObservation: true,
            sourceContext: {
              matchKey: "match-1",
              source: "LEAGUE_MATCH",
              eventId: null,
              startsAt: new Date("2026-03-10T00:00:00Z"),
              opponent: "Rivertown FC",
            },
            observations: [
              {
                id: "obs-1",
                extractionRunId: "run-1",
                statement: "Held the line well.",
                explicitness: "EXPLICIT",
                scope: "PLAYER",
                phase: "GENERAL",
                polarity: "WORKING",
                createdAt: new Date("2026-03-10T00:00:00Z"),
                runCreatedAt: new Date("2026-03-10T00:00:00Z"),
                isActive: true,
                supersededAt: null,
              },
            ],
          }),
        ]}
        historyTruncated={false}
        orgSlug="demo"
      />,
    );

    expect(screen.getByText(/vs Rivertown FC/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View match" })).toHaveAttribute("href", "/o/demo/matches/match-1");
  });

  it("shows the parent Event as the link destination when the source is linked to an Event match", () => {
    render(
      <EvidenceLineageHistory
        groups={[
          group({
            hasActiveObservation: true,
            sourceContext: {
              matchKey: "event-match-1",
              source: "EVENT_MATCH",
              eventId: "event-1",
              startsAt: new Date("2026-04-01T00:00:00Z"),
              opponent: "Harbour United",
            },
            observations: [
              {
                id: "obs-1",
                extractionRunId: "run-1",
                statement: "Good tracking back.",
                explicitness: "EXPLICIT",
                scope: "PLAYER",
                phase: "GENERAL",
                polarity: "WORKING",
                createdAt: new Date("2026-04-01T00:00:00Z"),
                runCreatedAt: new Date("2026-04-01T00:00:00Z"),
                isActive: true,
                supersededAt: null,
              },
            ],
          }),
        ]}
        historyTruncated={false}
        orgSlug="demo"
      />,
    );

    expect(screen.getByText(/vs Harbour United/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View match" })).toHaveAttribute("href", "/o/demo/events/event-1");
  });

  it("does not invent a match link when the source has no match relation", () => {
    render(
      <EvidenceLineageHistory
        groups={[
          group({
            hasActiveObservation: true,
            sourceContext: null,
            observations: [
              {
                id: "obs-1",
                extractionRunId: "run-1",
                statement: "Team-level note.",
                explicitness: "EXPLICIT",
                scope: "TEAM",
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
        historyTruncated={false}
        orgSlug="demo"
      />,
    );

    expect(screen.getByText("Team-level note.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View match" })).not.toBeInTheDocument();
  });

  it("discloses when older superseded history beyond the fetched window is not shown", () => {
    render(<EvidenceLineageHistory groups={[group({ hasActiveObservation: true })]} historyTruncated={true} orgSlug="demo" />);
    expect(screen.getByText(/Older superseded history beyond the most recent window is not shown\./)).toBeInTheDocument();
  });

  it("shows no truncation disclosure when the full history was fetched", () => {
    render(<EvidenceLineageHistory groups={[group({ hasActiveObservation: true })]} historyTruncated={false} orgSlug="demo" />);
    expect(screen.queryByText(/Older superseded history beyond/)).not.toBeInTheDocument();
  });
});

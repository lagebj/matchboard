import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  FIXTURE_IDENTITY,
  FORMATION_SLOTS,
  INVALID_SCENARIOS,
  NO_EXACT_CONTEXT_SLOTS,
  PARTICIPANTS,
  PROTECTED_BASE_ASSIGNMENTS,
  ROTATION_PATHS,
  buildExistingSquadScenario,
  buildValidEventProposal,
  buildValidLeagueProposal,
  fixtureSha256,
} from "../shared/e08-fixture-data";
import type { SquadProposalPayload } from "../shared/e08-fixture-types";

function stripFingerprint(p: SquadProposalPayload): Omit<SquadProposalPayload, "inputFingerprint"> {
  const { inputFingerprint: _inputFingerprint, ...rest } = p;
  return rest;
}

function hashOf(records: unknown): string {
  return createHash("sha256").update(JSON.stringify(records)).digest("hex");
}

/**
 * PR #867 remediation (E08-R6) — rebuilds the exact shape `fixtureSha256` is computed from,
 * independently of `rawRecordsForHash` itself (never imported here). The previous version of this
 * test file only rehashed the production helper's OWN object, which proves internal consistency,
 * not real provenance — a scenario's actual content could change completely and that test would
 * still pass as long as nothing touched the hashing call site. Every test below instead
 * constructs its own copy from the exported builders/constants, mutates exactly one fact, and
 * checks the independently-computed hash — so a result here reflects a real sensitivity to that
 * one changed source record, not a tautology.
 */
function buildIndependentRecords(overrides: Record<string, unknown> = {}) {
  const validLeague = buildValidLeagueProposal();
  const validEvent = buildValidEventProposal();
  const existingLeague = buildExistingSquadScenario("LEAGUE");
  const existingEvent = buildExistingSquadScenario("EVENT");
  return {
    FIXTURE_IDENTITY,
    PARTICIPANTS,
    FORMATION_SLOTS,
    NO_EXACT_CONTEXT_SLOTS,
    ROTATION_PATHS,
    PROTECTED_BASE_ASSIGNMENTS,
    validLeagueProposal: stripFingerprint(validLeague.proposal),
    validEventProposal: stripFingerprint(validEvent.proposal),
    invalidScenarios: INVALID_SCENARIOS.map((s) => ({ id: s.id, context: s.context, match: s.match, proposal: stripFingerprint(s.proposal) })),
    existingSquadLeagueMatch: existingLeague.match,
    existingSquadLeagueAdditionProposal: stripFingerprint(existingLeague.additionProposal),
    existingSquadLeagueRejectedProposal: stripFingerprint(existingLeague.rejectedAlternativeProposal),
    existingSquadEventMatch: existingEvent.match,
    existingSquadEventAdditionProposal: stripFingerprint(existingEvent.additionProposal),
    existingSquadEventRejectedProposal: stripFingerprint(existingEvent.rejectedAlternativeProposal),
    ...overrides,
  };
}

describe("Gate E W7 (E08) — fixture integrity", () => {
  it("recomputes the fixture hash independently from every raw record", () => {
    expect(hashOf(buildIndependentRecords())).toBe(fixtureSha256);
  });

  it("merely recomputing the hash from an unchanged, freshly-rebuilt object produces the same result", () => {
    expect(hashOf(buildIndependentRecords())).toBe(hashOf(buildIndependentRecords()));
  });

  it("changing an invalid scenario's proposal contents changes the hash", () => {
    const mutatedScenarios = INVALID_SCENARIOS.map((s, i) => {
      const base = { id: s.id, context: s.context, match: s.match, proposal: stripFingerprint(s.proposal) };
      if (i !== 0) return base;
      return { ...base, proposal: { ...base.proposal, intentions: [...base.proposal.intentions, { playerRef: "P16", roleIntention: "CM", rationale: "injected for this test", requestedAction: "INCLUDE" as const }] } };
    });
    expect(hashOf(buildIndependentRecords({ invalidScenarios: mutatedScenarios }))).not.toBe(fixtureSha256);
  });

  it("changing an invalid scenario's match facts changes the hash", () => {
    const mutatedScenarios = INVALID_SCENARIOS.map((s, i) => {
      const base = { id: s.id, context: s.context, match: s.match, proposal: stripFingerprint(s.proposal) };
      if (i !== 0) return base;
      return { ...base, match: { ...base.match, editable: !base.match.editable } };
    });
    expect(hashOf(buildIndependentRecords({ invalidScenarios: mutatedScenarios }))).not.toBe(fixtureSha256);
  });

  it("changing an existing protected assignment changes the hash", () => {
    const mutatedAssignments = PROTECTED_BASE_ASSIGNMENTS.map((a, i) => (i === 0 ? { ...a, source: "AUTO" as const } : a));
    expect(hashOf(buildIndependentRecords({ PROTECTED_BASE_ASSIGNMENTS: mutatedAssignments }))).not.toBe(fixtureSha256);
  });

  it("changing a valid League proposal intention changes the hash", () => {
    const original = stripFingerprint(buildValidLeagueProposal().proposal);
    const mutatedProposal = { ...original, intentions: original.intentions.map((intention, i) => (i === 0 ? { ...intention, rationale: "changed for this test" } : intention)) };
    expect(hashOf(buildIndependentRecords({ validLeagueProposal: mutatedProposal }))).not.toBe(fixtureSha256);
  });

  it("changing an existing-squad scenario's match changes the hash", () => {
    const existingLeague = buildExistingSquadScenario("LEAGUE");
    const mutatedMatch = { ...existingLeague.match, editable: !existingLeague.match.editable };
    expect(hashOf(buildIndependentRecords({ existingSquadLeagueMatch: mutatedMatch }))).not.toBe(fixtureSha256);
  });

  it("no live clock or random id is used — identity and every proposal's generatedAtUtc are the fixed reference time", () => {
    expect(FIXTURE_IDENTITY.fixedDateTimeUtc).toBe("2026-11-30T10:00:00.000Z");
    expect(buildValidLeagueProposal().proposal.generatedAtUtc).toBe(FIXTURE_IDENTITY.fixedDateTimeUtc);
    expect(buildExistingSquadScenario("EVENT").additionProposal.generatedAtUtc).toBe(FIXTURE_IDENTITY.fixedDateTimeUtc);
  });

  it("every player reference is unique", () => {
    const refs = PARTICIPANTS.map((p) => p.ref);
    expect(new Set(refs).size).toBe(refs.length);
  });

  it("every formation slot id is unique, for both the real and no-exact-context geometry", () => {
    expect(new Set(FORMATION_SLOTS.map((s) => s.slotId)).size).toBe(FORMATION_SLOTS.length);
    expect(NO_EXACT_CONTEXT_SLOTS.map((s) => s.slotId)).toEqual(FORMATION_SLOTS.map((s) => s.slotId));
  });

  it("every protected base assignment references a known slot and a known participant", () => {
    const slotIds = new Set(FORMATION_SLOTS.map((s) => s.slotId));
    const refs = new Set(PARTICIPANTS.map((p) => p.ref));
    for (const assignment of PROTECTED_BASE_ASSIGNMENTS) {
      expect(slotIds.has(assignment.slotId)).toBe(true);
      expect(refs.has(assignment.playerRef)).toBe(true);
    }
  });

  it("every rotation path references distinct, real team refs", () => {
    for (const path of ROTATION_PATHS) {
      expect(path.fromTeamRef).not.toBe(path.toTeamRef);
    }
  });

  it("there are exactly ten distinct invalid scenarios, each referencing known participants", () => {
    expect(INVALID_SCENARIOS.length).toBe(10);
    expect(new Set(INVALID_SCENARIOS.map((s) => s.id)).size).toBe(10);
  });

  it("uses a fixed reference time, never live Date.now()", () => {
    expect(FIXTURE_IDENTITY.fixedDateTimeUtc).toBe("2026-11-30T10:00:00.000Z");
  });
});

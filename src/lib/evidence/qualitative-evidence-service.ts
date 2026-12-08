import "server-only";

import { db } from "@/lib/db";
import { computeSourceFingerprint, type JsonValue } from "@/lib/ai/fingerprints";
import type {
  PrismaClient,
  QualitativeEvidenceSourceType,
  QualitativeEvidenceScope,
  QualitativeEvidencePhase,
  QualitativeEvidencePolarity,
  QualitativeEvidenceExplicitness,
  MatchPeriod,
} from "@/generated/prisma/client";

/**
 * Reusable coach-reported qualitative evidence (ADR-0152 §4, bundle `04_QUALITATIVE_EVIDENCE_MODEL.md`).
 * Every observation this module writes carries `origin = COACH_REPORTED` implicitly — AI
 * extraction (a later slice) is a parsing mechanism over coach text, never inference; inference
 * stays in `AiAdvisorInsight`. This module owns only the DETERMINISTIC derivation path (bundle
 * §9/§14) — sources that already supply structure (a selected tactical theme + comment). The
 * AI_STRUCTURED path (queued, provider-backed) is a later slice.
 */

export type TransactionClient = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

export type NewQualitativeObservationInput = {
  scope: QualitativeEvidenceScope;
  phase: QualitativeEvidencePhase;
  polarity: QualitativeEvidencePolarity;
  statement: string;
  period?: MatchPeriod | null;
  playerId?: string | null;
  secondaryPlayerId?: string | null;
  explicitness?: QualitativeEvidenceExplicitness;
};

/**
 * League-only for now — `teamId` has no resolution path for an Event match (no `Team` relation
 * anywhere in Event's own model tree, and this app supports multi-team organisations, so there
 * is no safe default). See https://github.com/lagebj/matchboard/issues/691.
 */
export type QualitativeEvidenceMatchSubject = { matchId: string };

export type RecordDeterministicExtractionInput = {
  organisationId: string;
  teamId: string;
  sourceType: QualitativeEvidenceSourceType;
  sourceId: string;
  /** Already-normalized fingerprint payload (bundle §10) — trimmed/CRLF-normalized text plus
   * every structured field that changes the derived claims; nothing else (a debrief field this
   * source type doesn't read must never be part of its fingerprint). */
  fingerprintPayload: JsonValue;
  subject: QualitativeEvidenceMatchSubject;
  observations: NewQualitativeObservationInput[];
};

export type RecordDeterministicExtractionResult =
  | { status: "UNCHANGED"; runId: string }
  | { status: "RECORDED"; runId: string; observationCount: number };

/**
 * Bundle §9/§11/§14 — deterministic derivation: fingerprint-keyed idempotency (the exact same
 * normalized source never re-derives — the unique index on
 * `(organisationId, sourceType, sourceId, sourceFingerprint)` is what actually enforces this),
 * and superseding whatever prior successful run existed for the same `(sourceType, sourceId)`
 * lineage when the fingerprint changes. Safe to call with zero observations (e.g. a coach
 * retracted a claim on resubmit) — that still supersedes stale prior evidence; it just leaves
 * nothing active to replace it with (bundle §11: "never replace good evidence with a failed
 * run" — inapplicable here since deterministic derivation cannot fail, but the same "retracted
 * claims must stop being active" principle applies to an empty result).
 */
export async function recordDeterministicExtraction(
  input: RecordDeterministicExtractionInput,
  client?: TransactionClient,
): Promise<RecordDeterministicExtractionResult> {
  const prisma = client ?? db;
  const sourceFingerprint = computeSourceFingerprint(input.fingerprintPayload);

  const existing = await prisma.qualitativeEvidenceExtractionRun.findFirst({
    where: { organisationId: input.organisationId, sourceType: input.sourceType, sourceId: input.sourceId, sourceFingerprint },
    select: { id: true },
  });
  if (existing) return { status: "UNCHANGED", runId: existing.id };

  async function write(tx: TransactionClient): Promise<string> {
    await tx.qualitativeEvidenceExtractionRun.updateMany({
      where: { organisationId: input.organisationId, sourceType: input.sourceType, sourceId: input.sourceId, status: "SUCCEEDED", supersededAt: null },
      data: { supersededAt: new Date() },
    });

    const inputChars = JSON.stringify(input.fingerprintPayload).length;
    const run = await tx.qualitativeEvidenceExtractionRun.create({
      data: {
        organisationId: input.organisationId,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        sourceFingerprint,
        derivationMethod: "DETERMINISTIC",
        status: "SUCCEEDED",
        inputChars,
        outputChars: input.observations.reduce((n, o) => n + o.statement.length, 0),
      },
    });

    if (input.observations.length > 0) {
      await tx.qualitativeEvidenceObservation.createMany({
        data: input.observations.map((o) => ({
          organisationId: input.organisationId,
          extractionRunId: run.id,
          teamId: input.teamId,
          matchId: input.subject.matchId,
          playerId: o.playerId ?? undefined,
          secondaryPlayerId: o.secondaryPlayerId ?? undefined,
          scope: o.scope,
          phase: o.phase,
          polarity: o.polarity,
          explicitness: o.explicitness ?? "EXPLICIT",
          period: o.period ?? undefined,
          statement: o.statement,
        })),
      });
    }

    return run.id;
  }

  if (client) {
    const runId = await write(client);
    return { status: "RECORDED", runId, observationCount: input.observations.length };
  }

  const runId = await db.$transaction((tx) => write(tx));

  // ADR-0156 §6 best-effort eager refresh, fired only once this function's own transaction has
  // committed (not when `client` was supplied -- that transaction is caller-owned and may not
  // have committed yet, which would make a refresh read stale data). Deterministic, no AI call,
  // and already swallows its own failures.
  const { refreshTeamSeasonProfileBestEffort } = await import("@/lib/team-season-profile/service");
  await refreshTeamSeasonProfileBestEffort(input.subject.matchId, input.organisationId);

  return { status: "RECORDED", runId, observationCount: input.observations.length };
}

type ObservationRow = {
  id: string;
  scope: QualitativeEvidenceScope;
  phase: QualitativeEvidencePhase;
  polarity: QualitativeEvidencePolarity;
  explicitness: QualitativeEvidenceExplicitness;
  period: MatchPeriod | null;
  statement: string;
  playerId: string | null;
  secondaryPlayerId: string | null;
  matchId: string | null;
  eventMatchId: string | null;
  createdAt: Date;
};

const ACTIVE_OBSERVATION_SELECT = {
  id: true,
  scope: true,
  phase: true,
  polarity: true,
  explicitness: true,
  period: true,
  statement: true,
  playerId: true,
  secondaryPlayerId: true,
  matchId: true,
  eventMatchId: true,
  createdAt: true,
} as const;

/** Every read helper below returns only SUCCEEDED, non-superseded runs' observations (bundle
 * §16: "return only successful non-superseded runs") — guest-derived evidence is never persisted
 * here at all (writePlayerObservations excludes guests upstream), so there is nothing further to
 * filter for that. */
const ACTIVE_RUN_FILTER = { extractionRun: { status: "SUCCEEDED" as const, supersededAt: null } };

export async function getQualitativeEvidenceForMatch(
  ref: { matchId: string } | { eventMatchId: string },
  organisationId: string,
): Promise<ObservationRow[]> {
  return db.qualitativeEvidenceObservation.findMany({
    where: { organisationId, ...("matchId" in ref ? { matchId: ref.matchId } : { eventMatchId: ref.eventMatchId }), ...ACTIVE_RUN_FILTER },
    select: ACTIVE_OBSERVATION_SELECT,
    orderBy: { createdAt: "asc" },
  });
}

export async function getQualitativeEvidenceForTeamWindow(
  teamId: string,
  from: Date,
  to: Date,
  organisationId: string,
  limit = 200,
): Promise<ObservationRow[]> {
  return db.qualitativeEvidenceObservation.findMany({
    where: { organisationId, teamId, createdAt: { gte: from, lte: to }, ...ACTIVE_RUN_FILTER },
    select: ACTIVE_OBSERVATION_SELECT,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

/** ADR-0152 §6 "Recent team patterns" (bundle `05_ASSISTANT_COACH_LEARNING_PIPELINE.md`) — evidence
 * for a caller-selected bounded set of prior matches (e.g. "the last 8 completed matches in the
 * last 42 days"), rather than a raw date window alone. Distinct from
 * `getQualitativeEvidenceForTeamWindow`: that one caps by count within a window; this one takes
 * the exact match set the caller already decided is in scope. */
export async function getQualitativeEvidenceForMatches(matchIds: string[], organisationId: string): Promise<ObservationRow[]> {
  if (matchIds.length === 0) return [];
  return db.qualitativeEvidenceObservation.findMany({
    where: { organisationId, matchId: { in: matchIds }, ...ACTIVE_RUN_FILTER },
    select: ACTIVE_OBSERVATION_SELECT,
    orderBy: { createdAt: "desc" },
  });
}

export type RecentLockedMatch = { id: string; opponentTeamId: string | null };

/** Bundle §6/§18 "42-day/max-eight-match window" — shared between `post_match_review`'s own
 * recent-team-patterns section and `weekly_team_review`'s recurring-theme aggregate; both need
 * exactly the same "this team's prior matches with a LOCKED report, within a rolling day window
 * ending at some anchor" query, just anchored differently (the current match's kickoff vs. the
 * end of the reviewed week). `PostMatchReport` has no `match` relation field (only a scalar,
 * unique `matchId`), so this is necessarily two queries — candidate matches by team/date, then
 * which of those actually reached LOCKED — not one relational query. */
export async function findRecentLockedMatches(
  teamId: string,
  organisationId: string,
  before: Date,
  windowDays: number,
  maxMatches: number,
): Promise<RecentLockedMatch[]> {
  const windowStart = new Date(before.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const candidateMatches = await db.match.findMany({
    where: { organisationId, teamId, startsAt: { gte: windowStart, lt: before } },
    select: { id: true, opponentTeamId: true },
    orderBy: { startsAt: "desc" },
  });
  if (candidateMatches.length === 0) return [];

  const lockedReports = await db.postMatchReport.findMany({
    where: { organisationId, matchId: { in: candidateMatches.map((m) => m.id) }, status: "LOCKED" },
    select: { matchId: true },
  });
  const lockedMatchIds = new Set(lockedReports.map((r) => r.matchId));
  return candidateMatches.filter((m) => lockedMatchIds.has(m.id)).slice(0, maxMatches);
}

/** Deduplicates exact repeated normalized statements, keeping the newest — the one piece of
 * bundle §7 "Historical evidence priority" that applies regardless of which capability is doing
 * the ranking (post_match_review's own 4-tier priority sort and weekly_team_review's simpler
 * recency-only sort both need this same dedup first). */
export function dedupeQualitativeObservationsByStatement<T extends { statement: string; createdAt: Date }>(observations: T[]): T[] {
  const seenStatements = new Map<string, T>();
  for (const o of observations) {
    const key = o.statement.trim().toLowerCase();
    const existing = seenStatements.get(key);
    if (!existing || o.createdAt > existing.createdAt) seenStatements.set(key, o);
  }
  return [...seenStatements.values()];
}

export async function getQualitativeEvidenceForOpponent(
  teamId: string,
  opponentTeamId: string,
  organisationId: string,
  limitMatches = 10,
): Promise<ObservationRow[]> {
  const recentMatchIds = await db.match.findMany({
    where: { organisationId, teamId, opponentTeamId },
    select: { id: true },
    orderBy: { startsAt: "desc" },
    take: limitMatches,
  });
  const matchIds = recentMatchIds.map((m) => m.id);
  if (matchIds.length === 0) return [];

  return db.qualitativeEvidenceObservation.findMany({
    where: { organisationId, teamId, scope: "OPPONENT", matchId: { in: matchIds }, ...ACTIVE_RUN_FILTER },
    select: ACTIVE_OBSERVATION_SELECT,
    orderBy: { createdAt: "desc" },
  });
}

export async function getQualitativeEvidenceForPlayer(
  playerId: string,
  from: Date,
  to: Date,
  organisationId: string,
  limit = 50,
): Promise<ObservationRow[]> {
  return db.qualitativeEvidenceObservation.findMany({
    where: {
      organisationId,
      createdAt: { gte: from, lte: to },
      OR: [{ playerId }, { secondaryPlayerId: playerId }],
      ...ACTIVE_RUN_FILTER,
    },
    select: ACTIVE_OBSERVATION_SELECT,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export type QualitativeEvidenceLineageObservationEntry = {
  id: string;
  extractionRunId: string;
  statement: string;
  explicitness: QualitativeEvidenceExplicitness;
  scope: QualitativeEvidenceScope;
  phase: QualitativeEvidencePhase;
  polarity: QualitativeEvidencePolarity;
  createdAt: Date;
  runCreatedAt: Date;
  isActive: boolean;
  supersededAt: Date | null;
};

/** The match this source's observations were recorded against, when one of the two exclusive
 * match relations on `QualitativeEvidenceObservation` is set (never both). Shaped to be passed
 * directly into `matchHref()` (`player-detail-production-adapter.ts`) without re-deriving the
 * link convention here. `null` for a source with no match relation (e.g. a team-level or
 * clarification source) — never fabricated. */
export type QualitativeEvidenceLineageSourceContext = {
  matchKey: string;
  source: "LEAGUE_MATCH" | "EVENT_MATCH";
  eventId: string | null;
  startsAt: Date;
  opponent: string;
};

/** Grouped by the source's own identity (`organisationId + sourceType + sourceId`), never by
 * wording or inferred player identity — multiple extraction runs over the same source form one
 * lineage. `hasActiveObservation` is false only when the group's most recent successful run
 * produced zero observations (a successful empty replacement / retraction): the prior
 * observations remain visible as superseded, but nothing in the group counts as active evidence.
 * `hasUnresolvedFailedAttempt` records that a later run on this exact source failed validation
 * (bundle §11: a failed run never supersedes) — surfaced generically, never as a specific cause,
 * since the real failure path (`qualitative-evidence-extraction-runner.ts`) collapses every
 * shape and semantic rejection into the same `failureCode`. Resolved from the real extraction-run
 * chronology (every `SUCCEEDED`/`FAILED` run for this source), not merely from runs that happen
 * to have produced an observation — a successful empty replacement has no observation of its own
 * but still resolves an earlier failure. */
export type QualitativeEvidenceLineageGroup = {
  sourceType: QualitativeEvidenceSourceType;
  sourceId: string;
  /** Chronological, oldest first. */
  observations: QualitativeEvidenceLineageObservationEntry[];
  hasActiveObservation: boolean;
  hasUnresolvedFailedAttempt: boolean;
  latestUnresolvedFailedAttemptAt: Date | null;
  sourceContext: QualitativeEvidenceLineageSourceContext | null;
};

export type QualitativeEvidenceLineageResult = {
  groups: QualitativeEvidenceLineageGroup[];
  /** `true` when the bounded SUPERSEDED-only query reached `limit` and older superseded
   * observations beyond that window may exist but were not fetched. Derived exclusively from the
   * superseded side of the query (PR #884, second remediation round) — a player with more than
   * `limit` *active* observations never sets this, since active evidence is never bounded by
   * `limit` in the first place. The presentation must disclose this rather than imply
   * completeness of the superseded history. */
  historyTruncated: boolean;
};

const LINEAGE_OBSERVATION_SELECT = {
  id: true,
  extractionRunId: true,
  statement: true,
  explicitness: true,
  scope: true,
  phase: true,
  polarity: true,
  createdAt: true,
  match: { select: { id: true, startsAt: true, opponent: true } },
  eventMatch: { select: { id: true, eventId: true, startsAt: true, opponentName: true } },
  extractionRun: {
    select: { sourceType: true, sourceId: true, status: true, supersededAt: true, createdAt: true },
  },
} as const;

function deriveSourceContext(
  o: { match: { id: string; startsAt: Date; opponent: string } | null; eventMatch: { id: string; eventId: string; startsAt: Date; opponentName: string } | null },
): QualitativeEvidenceLineageSourceContext | null {
  if (o.match) {
    return { matchKey: o.match.id, source: "LEAGUE_MATCH", eventId: null, startsAt: o.match.startsAt, opponent: o.match.opponent };
  }
  if (o.eventMatch) {
    return { matchKey: o.eventMatch.id, source: "EVENT_MATCH", eventId: o.eventMatch.eventId, startsAt: o.eventMatch.startsAt, opponent: o.eventMatch.opponentName };
  }
  return null;
}

/** Historical lineage (active + superseded) for every source that has ever produced evidence
 * about this player, as primary or secondary reference. Unlike every helper above, this
 * deliberately looks past `ACTIVE_RUN_FILTER` — it is the one reader allowed to see superseded
 * evidence, and it exists only for inspection, never as an input to a calculation.
 *
 * Correctness guarantees (PR #884, second remediation round): active and superseded evidence are
 * fetched by two SEPARATE queries, not one mixed newest-first window split after the fact.
 * - Active: `ACTIVE_RUN_FILTER`, no `take` — every currently active observation is always
 *   included, no matter how many of them exist.
 * - Superseded: the logical complement of `ACTIVE_RUN_FILTER` among observations that exist at
 *   all (every observation's own run is always `SUCCEEDED` — only a successful run ever creates
 *   one — so that complement is exactly "`SUCCEEDED` and already superseded"), bounded by
 *   `take: limit + 1` to detect truncation.
 * `historyTruncated` is derived *exclusively* from the superseded query — a player with more
 * than `limit` active observations and zero superseded ones is never reported as truncated. */
export async function getQualitativeEvidenceLineageForPlayer(
  playerId: string,
  organisationId: string,
  limit = 100,
): Promise<QualitativeEvidenceLineageResult> {
  const playerFilter = { organisationId, OR: [{ playerId }, { secondaryPlayerId: playerId }] };
  const deterministicOrder = [{ createdAt: "desc" as const }, { id: "desc" as const }];

  const [activeObservations, supersededRaw] = await Promise.all([
    db.qualitativeEvidenceObservation.findMany({
      where: { ...playerFilter, ...ACTIVE_RUN_FILTER },
      select: LINEAGE_OBSERVATION_SELECT,
      orderBy: deterministicOrder,
    }),
    db.qualitativeEvidenceObservation.findMany({
      where: { ...playerFilter, extractionRun: { status: "SUCCEEDED" as const, supersededAt: { not: null } } },
      select: LINEAGE_OBSERVATION_SELECT,
      orderBy: deterministicOrder,
      take: limit + 1,
    }),
  ]);

  const historyTruncated = supersededRaw.length > limit;
  const supersededWindow = historyTruncated ? supersededRaw.slice(0, limit) : supersededRaw;

  const observationsById = new Map<string, (typeof activeObservations)[number]>();
  for (const o of [...activeObservations, ...supersededWindow]) observationsById.set(o.id, o);
  const observations = [...observationsById.values()];

  if (observations.length === 0) return { groups: [], historyTruncated };

  const groupsByKey = new Map<string, QualitativeEvidenceLineageGroup>();
  for (const o of observations) {
    const run = o.extractionRun;
    const key = `${run.sourceType}:${run.sourceId}`;
    let group = groupsByKey.get(key);
    if (!group) {
      group = {
        sourceType: run.sourceType,
        sourceId: run.sourceId,
        observations: [],
        hasActiveObservation: false,
        hasUnresolvedFailedAttempt: false,
        latestUnresolvedFailedAttemptAt: null,
        sourceContext: deriveSourceContext(o),
      };
      groupsByKey.set(key, group);
    }
    const isActive = run.status === "SUCCEEDED" && run.supersededAt === null;
    group.observations.push({
      id: o.id,
      extractionRunId: o.extractionRunId,
      statement: o.statement,
      explicitness: o.explicitness,
      scope: o.scope,
      phase: o.phase,
      polarity: o.polarity,
      createdAt: o.createdAt,
      runCreatedAt: run.createdAt,
      isActive,
      supersededAt: run.supersededAt,
    });
    if (isActive) group.hasActiveObservation = true;
  }

  const groups = [...groupsByKey.values()];
  for (const group of groups) {
    group.observations.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
  }

  // Bounded per-source lookup (PR #884, third remediation round): only the single most recent
  // SUCCEEDED run and the single most recent FAILED run per source are ever needed. If even the
  // LATEST failed run predates the latest success, every other (older) failed run does too, so
  // there is no correctness reason to load a source's complete run history to answer "is there
  // currently an unresolved failure." A prior version of this used `distinct` + `orderBy`,
  // assuming Prisma would push that down to PostgreSQL's `DISTINCT ON`. It does not: without the
  // `nativeDistinct` preview feature (not enabled in this schema), Prisma's query engine fetches
  // every matching row and deduplicates it in application memory -- bounded in query COUNT, but
  // not in row count. `groupBy()` with `_max` is a genuine database-side aggregate (`GROUP BY` +
  // `MAX()`), returning at most one row per `(sourceType, sourceId, status)` combination that
  // actually exists, computed by PostgreSQL itself.
  const sourceOr = groups.map((g) => ({ sourceType: g.sourceType, sourceId: g.sourceId }));
  const runAggregates = await db.qualitativeEvidenceExtractionRun.groupBy({
    by: ["sourceType", "sourceId", "status"],
    where: { organisationId, status: { in: ["SUCCEEDED", "FAILED"] }, OR: sourceOr },
    _max: { createdAt: true },
  });

  const latestSucceededMsByKey = new Map<string, number>();
  const latestFailedByKey = new Map<string, Date>();
  for (const r of runAggregates) {
    const latest = r._max.createdAt;
    if (!latest) continue;
    const key = `${r.sourceType}:${r.sourceId}`;
    if (r.status === "SUCCEEDED") latestSucceededMsByKey.set(key, latest.getTime());
    else latestFailedByKey.set(key, latest);
  }

  for (const group of groups) {
    const key = `${group.sourceType}:${group.sourceId}`;
    const latestSuccessMs = latestSucceededMsByKey.get(key) ?? -Infinity;
    const latestFailure = latestFailedByKey.get(key) ?? null;
    const unresolved = latestFailure !== null && latestFailure.getTime() > latestSuccessMs;
    group.hasUnresolvedFailedAttempt = unresolved;
    group.latestUnresolvedFailedAttemptAt = unresolved ? latestFailure : null;
  }

  return { groups, historyTruncated };
}

import { db } from "@/lib/db";
import { Prisma, type DerivedMeasurement } from "@/generated/prisma/client";
import type { FootballMatchRef } from "@/lib/evidence/football-match-ref";
import { buildMatchContextPack, type MeasurementDraft } from "./context-pack";
import { recomputePlayerTrends } from "./recompute-player-trends";
import { canonicalJsonEqual } from "./materialization-equality";

/**
 * Persistence for the match derivation service (ADR-0155 step B3). "Replace current derived
 * materialization" (source bundle §05) -- never hand-patches a `DerivedMeasurement` row's content
 * out from under its own identity. Idempotent in two senses: identical inputs at an unchanged
 * algorithm version produce the same `inputRevision` (ADR-0155 §6, unchanged), AND (AU-D6a
 * remediation, 2026-12-10) recomputing unchanged evidence now preserves the existing rows' own
 * `id`s rather than deleting and recreating them wholesale on every call.
 *
 * Why identity stability matters beyond tidiness: `buildAssistantCoachContext()`
 * (`src/lib/ai/context/assistant-coach.ts`) embeds each measurement's own `id` directly in the
 * normalized context it fingerprints. A delete-and-recreate-every-time strategy would silently
 * change that fingerprint on every recompute even when the underlying football evidence (and
 * therefore the correct computed output) had not changed at all -- defeating the exact "reuse a
 * review until relevant source state changes" contract the earlier AU-D6a fingerprint fix (the
 * removal of `generatedAt`) restored. It would also leave any already-persisted
 * `AssistantCoachHypothesis.supportingRefs`/`contradictingRefs` citing the old, now-deleted row
 * id dangling, even when nothing about the cited evidence actually changed.
 *
 * The diff below is a three-way reconciliation against each measurement's own natural identity
 * (`playerId` + `metricKey` + `scopeKey` + `dimensions` -- never metric VALUE, which is content,
 * not identity): an identity-matched row whose full content is unchanged is left completely
 * untouched (no write, no new `computedAt`); an identity-matched row whose content differs is
 * updated in place (same `id`, new content, `computedAt` bumped); an identity with no existing
 * row is inserted fresh; an existing row whose identity no longer appears in the new drafts is
 * deleted (the measurement is no longer produced -- never kept merely to preserve its id). This
 * is the smallest correction that satisfies the brief's own invariants without a new identifier
 * convention, an upsert-everywhere strategy, or a semantic (value-based) fingerprint scheme.
 *
 * No `import "server-only"` -- see context-pack.ts's own comment on why: this module is called
 * from plain-Node CLI scripts (scripts/recompute-development-context.ts), where that guard
 * throws outright, and the barrel exclusion already keeps it out of client-component reach.
 */

function measurementIdentityKey(playerId: string, metricKey: string, scopeKey: string, dimensions: Record<string, string>): string {
  const sortedDims = Object.keys(dimensions)
    .sort()
    .map((key) => `${key}=${dimensions[key]}`)
    .join("&");
  return `${playerId}\u0000${metricKey}\u0000${scopeKey}\u0000${sortedDims}`;
}

/** Every field that represents this measurement's actual materialized content -- excludes `id`,
 * `organisationId`/`matchId`/`eventMatchId`/`playerId`/`metricKey`/`scopeType`/`scopeKey`/
 * `dimensions` (identity, not content, and already matched by the time this runs), and
 * `computedAt` (storage metadata, not evidence). */
function measurementContent(draft: MeasurementDraft) {
  return {
    metricVersion: draft.metricVersion,
    value: draft.value,
    unit: draft.unit,
    numerator: draft.numerator ?? null,
    denominator: draft.denominator ?? null,
    denominatorUnit: draft.denominatorUnit ?? null,
    presentationScale: draft.presentationScale ?? null,
    exposureSeconds: draft.quality.exposureSeconds ?? null,
    coverage: draft.quality.coverage,
    eligible: draft.quality.eligible,
    missingInputs: draft.quality.missingInputs,
    warnings: draft.quality.warnings,
    sourceRefs: draft.sourceRefs,
    inputRevision: draft.inputRevision,
  };
}

function existingMeasurementContent(row: DerivedMeasurement) {
  return {
    metricVersion: row.metricVersion,
    value: row.value,
    unit: row.unit,
    numerator: row.numerator ?? null,
    denominator: row.denominator ?? null,
    denominatorUnit: row.denominatorUnit ?? null,
    presentationScale: row.presentationScale ?? null,
    exposureSeconds: row.exposureSeconds ?? null,
    coverage: row.coverage,
    eligible: row.eligible,
    missingInputs: row.missingInputs,
    warnings: row.warnings,
    sourceRefs: row.sourceRefs,
    inputRevision: row.inputRevision,
  };
}

async function resolveOrganisationId(ref: FootballMatchRef): Promise<string | null> {
  if (ref.kind === "LEAGUE_MATCH") {
    const match = await db.match.findUnique({ where: { id: ref.matchId }, select: { organisationId: true } });
    return match?.organisationId ?? null;
  }
  const eventMatch = await db.eventMatch.findUnique({ where: { id: ref.eventMatchId }, select: { organisationId: true } });
  return eventMatch?.organisationId ?? null;
}

/**
 * Recomputes and reconciles every `DerivedMeasurement` row for one match (preserving the id of
 * any row whose identity and content are both unchanged -- see this file's own top comment), then
 * recomputes trends (ADR-0155 step B6) for every player this match affected -- bundle §05's
 * "recompute downstream trends affected by the match". A no-op (no delete, no insert, no trend
 * recompute) when the match ref itself cannot be resolved -- distinct from "resolved but zero
 * eligible measurements", which legitimately clears any stale rows down to none.
 *
 * "Affected players" (AU-D6a remediation) is the union of players with a *new* draft and players
 * who had an *existing* measurement for this match before this call -- never only the new
 * drafts' own players. A player who loses every measurement for this match (e.g. no longer has
 * eligible evidence here at all) still needs their trends recomputed to reflect that removal;
 * using only the new drafts' player set would silently leave their trends stale, still citing a
 * measurement this same call is about to delete.
 */
export async function persistMatchContextPack(ref: FootballMatchRef): Promise<{ measurementsWritten: number; trendsWritten: number }> {
  const organisationId = await resolveOrganisationId(ref);
  if (!organisationId) return { measurementsWritten: 0, trendsWritten: 0 };

  const drafts = await buildMatchContextPack(ref);
  const matchId = ref.kind === "LEAGUE_MATCH" ? ref.matchId : null;
  const eventMatchId = ref.kind === "EVENT_MATCH" ? ref.eventMatchId : null;
  const scopeWhere = ref.kind === "LEAGUE_MATCH" ? { matchId: ref.matchId } : { eventMatchId: ref.eventMatchId };

  const affectedPlayerIds = await db.$transaction(async (tx) => {
    const existingRows = await tx.derivedMeasurement.findMany({ where: scopeWhere });
    const existingByKey = new Map(
      existingRows.map((row) => [
        measurementIdentityKey(row.playerId, row.metricKey, row.scopeKey, row.dimensions as unknown as Record<string, string>),
        row,
      ]),
    );
    const keptIds = new Set<string>();

    for (const draft of drafts) {
      const key = measurementIdentityKey(draft.playerId, draft.metricKey, draft.scopeKey, draft.dimensions);
      const existing = existingByKey.get(key);
      if (existing) {
        keptIds.add(existing.id);
        if (!canonicalJsonEqual(existingMeasurementContent(existing), measurementContent(draft))) {
          await tx.derivedMeasurement.update({
            where: { id: existing.id },
            data: {
              metricVersion: draft.metricVersion,
              value: draft.value,
              unit: draft.unit,
              numerator: draft.numerator,
              denominator: draft.denominator,
              denominatorUnit: draft.denominatorUnit,
              presentationScale: draft.presentationScale,
              exposureSeconds: draft.quality.exposureSeconds,
              coverage: draft.quality.coverage,
              eligible: draft.quality.eligible,
              missingInputs: draft.quality.missingInputs as unknown as Prisma.InputJsonValue,
              warnings: draft.quality.warnings as unknown as Prisma.InputJsonValue,
              sourceRefs: draft.sourceRefs as unknown as Prisma.InputJsonValue,
              inputRevision: draft.inputRevision,
              computedAt: new Date(),
            },
          });
        }
        // else: identity and content both unchanged -- no write at all; the row, its id, and its
        // computedAt are all left exactly as they were.
      } else {
        const created = await tx.derivedMeasurement.create({
          data: {
            organisationId,
            matchId,
            eventMatchId,
            playerId: draft.playerId,
            metricKey: draft.metricKey,
            metricVersion: draft.metricVersion,
            scopeType: draft.scopeType,
            scopeKey: draft.scopeKey,
            value: draft.value,
            unit: draft.unit,
            numerator: draft.numerator,
            denominator: draft.denominator,
            denominatorUnit: draft.denominatorUnit,
            presentationScale: draft.presentationScale,
            exposureSeconds: draft.quality.exposureSeconds,
            coverage: draft.quality.coverage,
            eligible: draft.quality.eligible,
            missingInputs: draft.quality.missingInputs as unknown as Prisma.InputJsonValue,
            warnings: draft.quality.warnings as unknown as Prisma.InputJsonValue,
            dimensions: draft.dimensions as unknown as Prisma.InputJsonValue,
            sourceRefs: draft.sourceRefs as unknown as Prisma.InputJsonValue,
            inputRevision: draft.inputRevision,
          },
        });
        keptIds.add(created.id);
      }
    }

    const staleIds = existingRows.filter((row) => !keptIds.has(row.id)).map((row) => row.id);
    if (staleIds.length > 0) {
      await tx.derivedMeasurement.deleteMany({ where: { id: { in: staleIds } } });
    }

    return [...new Set([...existingRows.map((row) => row.playerId), ...drafts.map((draft) => draft.playerId)])];
  });

  let trendsWritten = 0;
  for (const playerId of affectedPlayerIds) {
    const outcome = await recomputePlayerTrends(playerId, organisationId);
    trendsWritten += outcome.trendsWritten;
  }

  return { measurementsWritten: drafts.length, trendsWritten };
}

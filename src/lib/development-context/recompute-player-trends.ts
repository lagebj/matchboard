import { db } from "@/lib/db";
import { Prisma, type DerivedTrend } from "@/generated/prisma/client";
import { computeTrendDraft, dimensionGroupKey, type TrendDraft, type TrendWindowMeasurement } from "./trend-derivation";
import { getMetricDefinition, TREND_ENABLED_METRIC_KEYS } from "./metric-registry";
import { canonicalJsonEqual } from "./materialization-equality";
import type { EvidenceRef, MetricKey } from "./types";

/**
 * Trend recompute (ADR-0155 step B6). Player-scoped, not match-scoped -- a trend aggregates
 * across a player's whole eligible match history for one metric+dimension combination, so this
 * reconciles a player's current `DerivedTrend` rows against the freshly computed set, rather than
 * deleting and recreating every row unconditionally (AU-D6a remediation, 2026-12-10 -- mirrors
 * the same identity-preserving reconciliation `persistMatchContextPack` now applies to
 * `DerivedMeasurement`, for the identical reason: `buildAssistantCoachContext()` embeds each
 * trend's own `id` in the context it fingerprints, so an unconditional delete+recreate would
 * silently invalidate an unchanged Assistant Coach review and dangle any already-persisted
 * hypothesis citation on every single recompute, even when nothing about the player's trends
 * actually changed).
 *
 * A trend identity is `metricKey` + `dimensions` (playerId is fixed for the whole function call).
 * An identity-matched row whose full content (including `sourceRefs`) is unchanged is left
 * untouched; one whose content differs is updated in place (same `id`); a newly-eligible
 * combination is inserted; one that no longer computes a draft (e.g. it fell below the
 * six-eligible-match threshold, or its measurements disappeared) is deleted. Deliberately
 * compares `sourceRefs` too, not just the numeric fields -- a trend whose numbers are correct but
 * whose `sourceRefs` still carry the pre-fix match-scope-key mistake is NOT equivalent to a
 * correct trend, and this reconciliation's own content check is what repairs a legacy malformed
 * row (same identity, different content, updated in place) rather than leaving it stale forever.
 *
 * No `server-only` guard, matching every other file in this module (see context-pack.ts's own
 * comment on why).
 */

type EligibleRow = {
  id: string;
  metricKey: string;
  dimensions: unknown;
  value: number;
  numerator: number | null;
  denominator: number | null;
  matchId: string | null;
  eventMatchId: string | null;
  scopeKey: string;
};

async function resolveStartsAtByScopeKey(rows: EligibleRow[]): Promise<Map<string, Date>> {
  const matchIds = [...new Set(rows.filter((r) => r.matchId).map((r) => r.matchId!))];
  const eventMatchIds = [...new Set(rows.filter((r) => r.eventMatchId).map((r) => r.eventMatchId!))];

  const [matches, eventMatches] = await Promise.all([
    matchIds.length > 0 ? db.match.findMany({ where: { id: { in: matchIds } }, select: { id: true, startsAt: true } }) : [],
    eventMatchIds.length > 0
      ? db.eventMatch.findMany({ where: { id: { in: eventMatchIds } }, select: { id: true, startsAt: true } })
      : [],
  ]);

  const startsAtByScopeKey = new Map<string, Date>();
  for (const match of matches) startsAtByScopeKey.set(match.id, match.startsAt);
  for (const eventMatch of eventMatches) startsAtByScopeKey.set(eventMatch.id, eventMatch.startsAt);
  return startsAtByScopeKey;
}

/** Every field that represents a trend's actual materialized content -- excludes `id`,
 * `organisationId`/`playerId`/`metricKey`/`dimensions` (identity, already matched by the time
 * this runs), and `computedAt` (storage metadata, not evidence). */
function trendContent(draft: TrendDraft, sourceRefs: EvidenceRef[]) {
  return {
    metricVersion: draft.metricVersion,
    previousWindowMatchIds: draft.previousWindowScopeKeys,
    latestWindowMatchIds: draft.latestWindowScopeKeys,
    previousValue: draft.previousValue,
    latestValue: draft.latestValue,
    delta: draft.delta,
    direction: draft.direction,
    materialityThreshold: draft.materialityThreshold,
    coverage: "COMPLETE" as const,
    eligible: true,
    missingInputs: [] as string[],
    warnings: [] as string[],
    sourceRefs,
    inputRevision: draft.inputRevision,
  };
}

function existingTrendContent(row: DerivedTrend) {
  return {
    metricVersion: row.metricVersion,
    previousWindowMatchIds: row.previousWindowMatchIds,
    latestWindowMatchIds: row.latestWindowMatchIds,
    previousValue: row.previousValue,
    latestValue: row.latestValue,
    delta: row.delta,
    direction: row.direction,
    materialityThreshold: row.materialityThreshold,
    coverage: row.coverage,
    eligible: row.eligible,
    missingInputs: row.missingInputs,
    warnings: row.warnings,
    sourceRefs: row.sourceRefs,
    inputRevision: row.inputRevision,
  };
}

/** Recomputes and reconciles every `DerivedTrend` row for one player, across every trend-enabled metric and dimension combination they have eligible data for. */
export async function recomputePlayerTrends(playerId: string, organisationId: string): Promise<{ trendsWritten: number }> {
  const rows = (await db.derivedMeasurement.findMany({
    where: { playerId, eligible: true, metricKey: { in: [...TREND_ENABLED_METRIC_KEYS] } },
    select: {
      id: true,
      metricKey: true,
      dimensions: true,
      value: true,
      numerator: true,
      denominator: true,
      matchId: true,
      eventMatchId: true,
      scopeKey: true,
    },
  })) as EligibleRow[];

  if (rows.length === 0) {
    await db.derivedTrend.deleteMany({ where: { playerId } });
    return { trendsWritten: 0 };
  }

  const startsAtByScopeKey = await resolveStartsAtByScopeKey(rows);

  const groups = new Map<
    string,
    { metricKey: MetricKey; dimensions: Record<string, string>; items: (TrendWindowMeasurement & { startsAt: Date; measurementId: string })[] }
  >();
  for (const row of rows) {
    const startsAt = startsAtByScopeKey.get(row.scopeKey);
    if (!startsAt) continue; // cannot chronologically order without a date -- skip rather than guess.

    const dimensions = row.dimensions as Record<string, string>;
    const key = dimensionGroupKey(row.metricKey, dimensions);
    const group = groups.get(key) ?? { metricKey: row.metricKey as MetricKey, dimensions, items: [] };
    group.items.push({
      scopeKey: row.scopeKey,
      value: row.value,
      numerator: row.numerator ?? undefined,
      denominator: row.denominator ?? undefined,
      startsAt,
      // The real, persisted DerivedMeasurement.id this window entry came from -- never the
      // scopeKey (match/event-match id) itself. `persistMatchContextPack()` replaces every
      // measurement for a match wholesale on each recompute, so within one metric+dimension
      // group there is at most one measurement per scopeKey -- this per-group map is exact, not
      // an arbitrary "a measurement sharing the same match id" guess.
      measurementId: row.id,
    });
    groups.set(key, group);
  }

  const drafts: { key: string; draft: TrendDraft; sourceRefs: EvidenceRef[] }[] = [];
  for (const [key, group] of groups.entries()) {
    const definition = getMetricDefinition(group.metricKey);
    const chronological = [...group.items].sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    const draft = computeTrendDraft(definition, group.dimensions, chronological);
    if (draft) {
      const scopeKeyToMeasurementId = new Map(group.items.map((item) => [item.scopeKey, item.measurementId]));
      const sourceRefs: EvidenceRef[] = [...new Set([...draft.previousWindowScopeKeys, ...draft.latestWindowScopeKeys])].map((scopeKey) => {
        const measurementId = scopeKeyToMeasurementId.get(scopeKey);
        // Defensive only -- every scopeKey in a draft's own windows was drawn from this exact
        // group's `chronological` array, which is where this map comes from; it cannot
        // legitimately be absent.
        if (!measurementId) throw new Error(`recomputePlayerTrends: no DerivedMeasurement id found for scopeKey ${scopeKey}`);
        return { kind: "DERIVED_MEASUREMENT", id: measurementId };
      });
      drafts.push({ key, draft, sourceRefs });
    }
  }

  await db.$transaction(async (tx) => {
    const existingTrends = await tx.derivedTrend.findMany({ where: { playerId } });
    const existingByKey = new Map(
      existingTrends.map((row) => [dimensionGroupKey(row.metricKey, row.dimensions as unknown as Record<string, string>), row]),
    );
    const keptIds = new Set<string>();

    for (const { key, draft, sourceRefs } of drafts) {
      const existing = existingByKey.get(key);
      const content = trendContent(draft, sourceRefs);
      if (existing) {
        keptIds.add(existing.id);
        if (!canonicalJsonEqual(existingTrendContent(existing), content)) {
          await tx.derivedTrend.update({
            where: { id: existing.id },
            data: {
              metricVersion: content.metricVersion,
              previousWindowMatchIds: content.previousWindowMatchIds as unknown as Prisma.InputJsonValue,
              latestWindowMatchIds: content.latestWindowMatchIds as unknown as Prisma.InputJsonValue,
              previousValue: content.previousValue,
              latestValue: content.latestValue,
              delta: content.delta,
              direction: content.direction,
              materialityThreshold: content.materialityThreshold,
              coverage: content.coverage,
              eligible: content.eligible,
              missingInputs: content.missingInputs as unknown as Prisma.InputJsonValue,
              warnings: content.warnings as unknown as Prisma.InputJsonValue,
              sourceRefs: content.sourceRefs as unknown as Prisma.InputJsonValue,
              inputRevision: content.inputRevision,
              computedAt: new Date(),
            },
          });
        }
        // else: identity and content (including sourceRefs) both unchanged -- no write at all.
      } else {
        const created = await tx.derivedTrend.create({
          data: {
            organisationId,
            playerId,
            metricKey: draft.metricKey,
            metricVersion: content.metricVersion,
            dimensions: draft.dimensions as unknown as Prisma.InputJsonValue,
            previousWindowMatchIds: content.previousWindowMatchIds as unknown as Prisma.InputJsonValue,
            latestWindowMatchIds: content.latestWindowMatchIds as unknown as Prisma.InputJsonValue,
            previousValue: content.previousValue,
            latestValue: content.latestValue,
            delta: content.delta,
            direction: content.direction,
            materialityThreshold: content.materialityThreshold,
            coverage: content.coverage,
            eligible: content.eligible,
            missingInputs: content.missingInputs as unknown as Prisma.InputJsonValue,
            warnings: content.warnings as unknown as Prisma.InputJsonValue,
            sourceRefs: content.sourceRefs as unknown as Prisma.InputJsonValue,
            inputRevision: content.inputRevision,
          },
        });
        keptIds.add(created.id);
      }
    }

    const staleIds = existingTrends.filter((row) => !keptIds.has(row.id)).map((row) => row.id);
    if (staleIds.length > 0) {
      await tx.derivedTrend.deleteMany({ where: { id: { in: staleIds } } });
    }
  });

  return { trendsWritten: drafts.length };
}

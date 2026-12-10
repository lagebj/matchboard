/**
 * Shared, tiny canonical-JSON equality helper for the derived-measurement/derived-trend
 * materialization diff (ADR-0155 step B3/B6, AU-D6a remediation). Deliberately NOT imported from
 * `src/lib/ai/fingerprints.ts` (which already has an equivalent `sortKeysDeep`) -- that module
 * sits in the AI layer, which already depends on `development-context`; reaching back up from
 * here for one small utility would invert the real dependency direction for no real benefit. This
 * is a self-contained, independent copy scoped to this module's own comparison need, not a reuse
 * of the AI layer's fingerprinting contract.
 */

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = sortKeysDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

/** Deep-equal for plain JSON-shaped values, independent of object key insertion order. Array
 * element order is preserved and does matter -- callers rely on this for `sourceRefs`/
 * `missingInputs`/`warnings`, none of which this module treats as independently sortable. */
export function canonicalJsonEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(sortKeysDeep(a)) === JSON.stringify(sortKeysDeep(b));
}

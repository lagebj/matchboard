/**
 * Raw-input parsing for the E06 whole-number rule fields (`minDaysBetweenAnyMatches`,
 * `warningThreshold`, and the optional rotation-path counts). This is deliberately a
 * *syntax* check only — "is this text a whole number at all" — and is strictly separate
 * from canonical domain validation (`validateRuleConfig()` in `src/lib/rules/validate-rules.ts`),
 * which decides whether a syntactically valid number violates an established rule (e.g.
 * negative minimum spacing). Mixing the two let `Number("")` and `Number("  ")` silently
 * become `0` — a malformed/empty field could previously be committed as a valid value
 * (PR #866 remediation, E06-R1). Never merge this back into a lossy `Number(text) || 0`.
 */
import type { ValidationResult } from "@/lib/rules/validate-rules";

export type ParsedWholeNumber =
  | { valid: true; value: number }
  | { valid: false; error: string };

const WHOLE_NUMBER_PATTERN = /^-?\d+$/;

export function parseWholeNumberInput(text: string): ParsedWholeNumber {
  const trimmed = text.trim();
  if (trimmed === "") {
    return { valid: false, error: "This field is required." };
  }
  if (!WHOLE_NUMBER_PATTERN.test(trimmed)) {
    return { valid: false, error: "Enter a whole number, with no decimal point or extra characters." };
  }
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value)) {
    return { valid: false, error: "Enter a smaller whole number." };
  }
  return { valid: true, value };
}

export type FieldStatus = { kind: "error" | "warning" | "none"; messages: string[] };

/**
 * Combines raw-input syntax status with canonical domain validation for one field — a raw
 * parse failure always wins (the domain validator never even runs against malformed input),
 * otherwise every matching canonical error/warning for this field is kept (not just the first),
 * so two simultaneous issues on the same field are never silently dropped.
 */
export function fieldStatus(parsed: ParsedWholeNumber, field: string, domain: ValidationResult): FieldStatus {
  if (!parsed.valid) return { kind: "error", messages: [parsed.error] };
  const errors = domain.errors.filter((e) => e.field === field).map((e) => e.message);
  if (errors.length > 0) return { kind: "error", messages: errors };
  const warnings = domain.warnings.filter((w) => w.field === field).map((w) => w.message);
  if (warnings.length > 0) return { kind: "warning", messages: warnings };
  return { kind: "none", messages: [] };
}

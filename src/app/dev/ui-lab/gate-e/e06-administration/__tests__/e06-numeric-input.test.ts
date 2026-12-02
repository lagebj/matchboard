import { describe, expect, it } from "vitest";
import { validateRuleConfig } from "@/lib/rules/validate-rules";
import { fieldStatus, parseWholeNumberInput } from "../shared/e06-numeric-input";

/**
 * PR #866 remediation, E06-R1: `Number("")` and `Number("   ")` both evaluate to `0`, which
 * previously let an empty or malformed field silently become a valid-looking saved value.
 * These are independent expectations, not copied back from the implementation under test.
 */
describe("parseWholeNumberInput — raw-input syntax, independent of canonical domain validation", () => {
  it("rejects empty input as a required-field error", () => {
    expect(parseWholeNumberInput("")).toEqual({ valid: false, error: "This field is required." });
  });

  it("rejects whitespace-only input as a required-field error", () => {
    expect(parseWholeNumberInput("   ")).toEqual({ valid: false, error: "This field is required." });
  });

  it("rejects incomplete numeric input (a bare sign)", () => {
    expect(parseWholeNumberInput("-").valid).toBe(false);
  });

  it("rejects fractional input as not a whole number", () => {
    expect(parseWholeNumberInput("1.5").valid).toBe(false);
    expect(parseWholeNumberInput("-2.1").valid).toBe(false);
  });

  it("rejects non-finite or non-numeric text", () => {
    expect(parseWholeNumberInput("Infinity").valid).toBe(false);
    expect(parseWholeNumberInput("abc").valid).toBe(false);
    expect(parseWholeNumberInput("1e10").valid).toBe(false);
  });

  it("rejects values outside safe integer precision", () => {
    const tooLarge = String(Number.MAX_SAFE_INTEGER) + "000";
    expect(parseWholeNumberInput(tooLarge).valid).toBe(false);
  });

  it("accepts zero", () => {
    expect(parseWholeNumberInput("0")).toEqual({ valid: true, value: 0 });
  });

  it("accepts positive whole numbers", () => {
    expect(parseWholeNumberInput("7")).toEqual({ valid: true, value: 7 });
  });

  it("parses negative whole numbers correctly — rejection is canonical validation's job, not the parser's", () => {
    expect(parseWholeNumberInput("-1")).toEqual({ valid: true, value: -1 });
  });

  it("trims surrounding whitespace around an otherwise valid whole number", () => {
    expect(parseWholeNumberInput("  4  ")).toEqual({ valid: true, value: 4 });
  });

  it("never falls back to 0 for malformed input, unlike the lossy Number(text) || 0 pattern it replaced", () => {
    for (const malformed of ["", "   ", "-", "1.5", "abc"]) {
      const result = parseWholeNumberInput(malformed);
      expect(result.valid).toBe(false);
      if (!result.valid) expect(result.error.length).toBeGreaterThan(0);
    }
  });
});

describe("fieldStatus — raw parse failure takes precedence over canonical domain validation", () => {
  const validRules = { id: "r1", name: "Ruleset", version: 1, minDaysBetweenAnyMatches: 3, warningThreshold: 3 };

  it("reports the raw parse error, not a domain result, when raw input is invalid", () => {
    const parsed = parseWholeNumberInput("");
    const domain = validateRuleConfig(validRules);
    const status = fieldStatus(parsed, "minDaysBetweenAnyMatches", domain);
    expect(status).toEqual({ kind: "error", messages: ["This field is required."] });
  });

  it("reports a canonical domain error for syntactically valid but domain-invalid input", () => {
    const parsed = parseWholeNumberInput("-1");
    const domain = validateRuleConfig({ ...validRules, minDaysBetweenAnyMatches: -1 });
    const status = fieldStatus(parsed, "minDaysBetweenAnyMatches", domain);
    expect(status.kind).toBe("error");
    expect(status.messages[0]).toMatch(/must not be negative/);
  });

  it("reports a canonical domain warning, distinct from an error, for valid-but-concerning input", () => {
    const parsed = parseWholeNumberInput("10");
    const domain = validateRuleConfig({ ...validRules, minDaysBetweenAnyMatches: 10 });
    const status = fieldStatus(parsed, "minDaysBetweenAnyMatches", domain);
    expect(status.kind).toBe("warning");
  });

  it("reports no status for syntactically and domain-valid input", () => {
    const parsed = parseWholeNumberInput("3");
    const domain = validateRuleConfig(validRules);
    const status = fieldStatus(parsed, "minDaysBetweenAnyMatches", domain);
    expect(status).toEqual({ kind: "none", messages: [] });
  });

  it("collects every matching issue for a field rather than dropping all but the first", () => {
    const parsed = parseWholeNumberInput("10");
    const domain = {
      errors: [],
      warnings: [
        { code: "w1", field: "minDaysBetweenAnyMatches", message: "first warning", severity: "warning" as const },
        { code: "w2", field: "minDaysBetweenAnyMatches", message: "second warning", severity: "warning" as const },
      ],
    };
    const status = fieldStatus(parsed, "minDaysBetweenAnyMatches", domain);
    expect(status.messages).toEqual(["first warning", "second warning"]);
  });
});

import { MATCHBOARD_DISPLAY_TIMEZONE, formatDateInDisplayTimezone } from "@/lib/date-utils";

/**
 * Every E04 view is a Server Component, so `formatKickoffDate()`/`formatKickoffTime()`
 * (`date-utils.ts`) are the wrong tools here — they read `Date.get*()`, the *rendering server's*
 * local timezone, not the coach's browser (that doc comment's own warning). This file reuses the
 * one existing Server-Component-safe formatter (`formatDateInDisplayTimezone`) for the date part
 * and adds the one missing piece — a time-of-day formatter pinned to the same
 * `MATCHBOARD_DISPLAY_TIMEZONE` constant, never a second timezone policy.
 */
export function formatOsloTime(value: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: MATCHBOARD_DISPLAY_TIMEZONE,
  }).format(value);
}

export function formatOsloDateTime(value: Date): string {
  return `${formatDateInDisplayTimezone(value)}, ${formatOsloTime(value)}`;
}

export { formatDateInDisplayTimezone };

import { LocaleNumberParser } from "@voloux/ui/core";

/** An hour, minute, or second in two digits, which are those of `locale`. */
export function formatTimeSegment(value: number, locale = "en-US"): string {
  const safe = Math.max(0, Math.floor(value));
  const options = { minimumIntegerDigits: 2, useGrouping: false };
  return LocaleNumberParser.formatNumber(safe, locale, options).padStart(2, "0");
}

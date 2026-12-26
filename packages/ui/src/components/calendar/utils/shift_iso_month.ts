import { formatIsoDate } from "./format_iso_date.js";
import { parseIsoDate } from "./parse_iso_date.js";

/** The same day in another month, or the last one of a month that is too short for it. */
export function shiftIsoMonth(isoDate: string, deltaMonths: number): string {
  const parsed = parseIsoDate(isoDate);
  if (parsed === null) {
    return isoDate;
  }
  const lastDay = new Date(Date.UTC(parsed.year, parsed.month + deltaMonths + 1, 0));
  return formatIsoDate(
    lastDay.getUTCFullYear(),
    lastDay.getUTCMonth(),
    Math.min(parsed.day, lastDay.getUTCDate()),
  );
}

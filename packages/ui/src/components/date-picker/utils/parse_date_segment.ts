import { dateYearRange } from "../constants/date_year_range.js";

import type { DateSegment } from "../types/date_segment.js";

/**
 * Reads the digits that were typed for a part of a date. One or two digits of a year stand for the
 * year that ends with them, at most 20 years ahead. Returns `null` for a part that does not exist,
 * such as month 0.
 */
export function parseDateSegment(
  segment: DateSegment,
  digits: string,
  currentYear: number,
): number | null {
  const typed = Number(digits);
  if (segment !== "year") {
    return typed === 0 ? null : Math.min(typed, segment === "month" ? 12 : 31);
  }
  const latestYear = currentYear + 20;
  const year = digits.length > 2 ? typed : latestYear - ((latestYear - typed) % 100);
  return year < dateYearRange.min || year > dateYearRange.max ? null : year;
}

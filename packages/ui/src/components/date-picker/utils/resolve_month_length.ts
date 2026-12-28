import type { DateParts } from "../types/date_parts.js";

/** The number of days that the month of the parts can have, as far as it is known. */
export function resolveMonthLength({ year, month }: DateParts): number {
  // In a leap year, February has all the days that it can have.
  return new Date(Date.UTC(year ?? 2000, month ?? 1, 0)).getUTCDate();
}

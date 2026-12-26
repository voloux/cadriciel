import { resolveMonthLength } from "./resolve_month_length.js";

import type { DateParts } from "../types/date_parts.js";

/** Takes the last day of the month in place of one that the month does not have. */
export function limitDateParts(parts: DateParts): DateParts {
  return parts.day === null
    ? parts
    : { ...parts, day: Math.min(parts.day, resolveMonthLength(parts)) };
}

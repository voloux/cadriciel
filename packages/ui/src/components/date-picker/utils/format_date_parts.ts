import { formatIsoDate, parseIsoDate } from "../../calendar/index.js";

import type { DateParts } from "../types/date_parts.js";

/** The ISO date of the parts, or `null` while a part is missing or there is no such day. */
export function formatDateParts({ year, month, day }: DateParts): string | null {
  if (year === null || month === null || day === null) {
    return null;
  }
  const isoDate = formatIsoDate(year, month - 1, day);
  return parseIsoDate(isoDate) === null ? null : isoDate;
}

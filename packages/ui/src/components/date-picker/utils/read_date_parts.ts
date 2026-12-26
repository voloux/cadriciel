import { parseIsoDate } from "../../calendar/index.js";

import type { DateParts } from "../types/date_parts.js";

export function readDateParts(isoDate: string | null): DateParts {
  const date = parseIsoDate(isoDate);
  return date === null
    ? { year: null, month: null, day: null }
    : { year: date.year, month: date.month + 1, day: date.day };
}

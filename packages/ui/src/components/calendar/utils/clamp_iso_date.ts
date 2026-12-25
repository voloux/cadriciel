import { parseIsoDate } from "./parse_iso_date.js";

/** The given day, or the nearest one that `minDate` and `maxDate` allow. */
export function clampIsoDate(
  isoDate: string,
  minDate: string | undefined,
  maxDate: string | undefined,
): string {
  if (minDate !== undefined && isoDate < minDate && parseIsoDate(minDate) !== null) {
    return minDate;
  }
  if (maxDate !== undefined && isoDate > maxDate && parseIsoDate(maxDate) !== null) {
    return maxDate;
  }
  return isoDate;
}

import { formatIsoDate } from "./format-iso-date.js";
import { parseIsoDate } from "./parse-iso-date.js";

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const parsed = parseIsoDate(isoDate);
  if (parsed === null) {
    return isoDate;
  }
  const shifted = new Date(Date.UTC(parsed.year, parsed.month, parsed.day + deltaDays));
  return formatIsoDate(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate());
}

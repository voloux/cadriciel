import { formatIsoDate } from "./format_iso_date.js";
import { parseIsoDate } from "./parse_iso_date.js";
import { resolveZonedIsoDate } from "./resolve_zoned_iso_date.js";

/** The given day, or today: in the given time zone, or else in the one of the device. */
export function resolveTodayIso(override: string | undefined, timeZone?: string): string {
  if (override !== undefined && parseIsoDate(override) !== null) {
    return override;
  }
  const now = new Date();
  const zonedToday = timeZone === undefined ? null : resolveZonedIsoDate(now, timeZone);
  return zonedToday ?? formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

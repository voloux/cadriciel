import { formatIsoDate } from "./format_iso_date.js";
import { parseIsoDate } from "./parse_iso_date.js";

export function resolveTodayIso(override: string | undefined): string {
  if (override !== undefined && parseIsoDate(override) !== null) {
    return override;
  }
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

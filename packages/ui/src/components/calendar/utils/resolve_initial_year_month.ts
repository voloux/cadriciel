import { parseIsoDate } from "./parse_iso_date.js";

export function resolveInitialYearMonth(
  propYear: number | undefined,
  propMonth: number | undefined,
  selectedIso: string | null,
  todayIso: string,
): { readonly year: number; readonly month: number } {
  if (propYear !== undefined && propMonth !== undefined) {
    return { year: propYear, month: propMonth };
  }
  const parsed = parseIsoDate(selectedIso) ?? parseIsoDate(todayIso);
  if (parsed !== null) {
    return { year: propYear ?? parsed.year, month: propMonth ?? parsed.month };
  }
  const now = new Date();
  return { year: propYear ?? now.getFullYear(), month: propMonth ?? now.getMonth() };
}

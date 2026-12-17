import { formatIsoDate, parseIsoDate, shiftIsoDate } from "../../calendar/index.js";

import type { DateRangePreset } from "../types/date_range_preset.js";

export function buildDefaultRangePresets(referenceDate?: string): readonly DateRangePreset[] {
  let anchorIso: string;
  if (referenceDate !== undefined && parseIsoDate(referenceDate) !== null) {
    anchorIso = referenceDate;
  } else {
    const now = new Date();
    anchorIso = formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  }

  return [
    { id: "last-7-days", label: "Last 7 days", start: shiftIsoDate(anchorIso, -6), end: anchorIso },
    {
      id: "last-30-days",
      label: "Last 30 days",
      start: shiftIsoDate(anchorIso, -29),
      end: anchorIso,
    },
  ];
}

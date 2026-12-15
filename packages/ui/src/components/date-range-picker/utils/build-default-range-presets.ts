import { formatIsoDate } from "../../calendar/utils/format-iso-date.js";
import { parseIsoDate } from "../../calendar/utils/parse-iso-date.js";
import { shiftIsoDate } from "../../calendar/utils/shift-iso-date.js";

import type { DateRangePreset } from "../types/date-range-preset.js";

export function buildDefaultRangePresets(referenceDate?: string): readonly DateRangePreset[] {
  let anchorIso: string;
  if (referenceDate !== undefined && parseIsoDate(referenceDate) !== null) {
    anchorIso = referenceDate;
  } else {
    const now = new Date();
    anchorIso = formatIsoDate(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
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

import { CALENDAR_PERIOD_COLUMNS } from "../constants/calendar_period_columns.js";

import type { CalendarWeekRow } from "../types/calendar_week_row.js";

/** The months of a year, or the years of a decade, in the rows of their view. */
export function buildPeriodRows(cells: CalendarWeekRow["cells"]): readonly CalendarWeekRow[] {
  const rows: CalendarWeekRow[] = [];
  for (let start = 0; start < cells.length; start += CALENDAR_PERIOD_COLUMNS) {
    const row = cells.slice(start, start + CALENDAR_PERIOD_COLUMNS);
    rows.push({ cells: row, key: row[0]?.isoDate ?? String(start) });
  }
  return rows;
}

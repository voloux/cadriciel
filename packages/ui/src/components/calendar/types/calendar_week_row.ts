import type { CalendarGrid } from "@voloux/ui/core";

export interface CalendarWeekRow {
  readonly key: string;
  readonly cells: CalendarGrid["cells"];
}

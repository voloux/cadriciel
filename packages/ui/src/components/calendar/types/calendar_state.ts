import type { CalendarGrid, TemporalState } from "@voloux/ui/core";

import type { CalendarNavControl } from "./calendar_nav_control.js";
import type { CalendarNavDirection } from "./calendar_nav_direction.js";
import type { CalendarView } from "./calendar_view.js";
import type { CalendarWeekRow } from "./calendar_week_row.js";

export interface CalendarState extends TemporalState {
  readonly activeView: CalendarView;
  readonly navDirection: CalendarNavDirection;
  readonly hoveredIso: string | null;
  readonly activeFocusIso: string | null;
  readonly hoveredPeriodKey: string | null;
  readonly navHovered: CalendarNavControl | null;
  readonly navFocused: CalendarNavControl | null;
  readonly todayIso: string;
  readonly firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly grid: CalendarGrid;
  readonly tabTargetIso: string;
  readonly weekRows: readonly CalendarWeekRow[];
  readonly headerLabel: string;
  readonly decadeStart: number;
}

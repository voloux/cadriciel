import type { TemporalState } from "@voloux/ui/core";

import type { CalendarView } from "../../calendar/index.js";
import type { DateRangePickerNavControl } from "./date_range_picker_nav_control.js";
import type { DateRangeValue } from "./date_range_value.js";

export interface DateRangePickerState extends TemporalState {
  readonly range: DateRangeValue;
  readonly leftYear: number;
  readonly leftMonth: number;
  readonly rightYear: number;
  readonly rightMonth: number;
  readonly leftView: CalendarView;
  readonly rightView: CalendarView;
  readonly navDirection: "left" | "right" | null;
  readonly navEpoch: number;
  readonly hoverDate: string | null;
  readonly dragPreview: { readonly start: string; readonly end: string } | null;
  readonly navHovered: DateRangePickerNavControl | null;
  readonly navFocused: DateRangePickerNavControl | null;
  readonly todayIso: string;
  readonly leftTitle: string;
  readonly rightTitle: string;
}

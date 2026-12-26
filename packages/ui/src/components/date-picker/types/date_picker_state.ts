import type { TemporalState } from "@voloux/ui/core";

import type { DateParts } from "./date_parts.js";

export interface DatePickerState extends TemporalState {
  readonly draftText: string | null;
  /** The parts that are shown while they are entered, before they make up a new date. */
  readonly draftParts: DateParts | null;
  readonly calendarYear: number | undefined;
  readonly calendarMonth: number | undefined;
  readonly inputFocused: boolean;
  readonly triggerHovered: boolean;
  readonly triggerFocused: boolean;
  readonly todayIso: string;
}

import type { TemporalState } from "@voloux/ui/core";

export interface DatePickerState extends TemporalState {
  readonly draftText: string | null;
  readonly calendarYear: number | undefined;
  readonly calendarMonth: number | undefined;
  readonly inputFocused: boolean;
  readonly triggerHovered: boolean;
  readonly triggerFocused: boolean;
  readonly todayIso: string;
}

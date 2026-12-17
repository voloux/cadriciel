import type { TemporalState } from "@voloux/ui/core";

import type { TimeHourFormat } from "./time_hour_format.js";
import type { TimeSegment } from "./time_segment.js";

export interface TimePickerState extends TemporalState {
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly hourFormat: TimeHourFormat;
  readonly displayHour: number;
  readonly isPm: boolean;
  readonly focusedSegment: TimeSegment | null;
  readonly focusVisible: boolean;
  readonly rollDirection: Readonly<Record<TimeSegment, "up" | "down" | null>>;
}

import type { TemporalState } from "@voloux/ui/core";

import type { DurationSegment } from "./duration_segment.js";

export interface DurationPickerState extends TemporalState {
  readonly totalSeconds: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly accessibleSummary: string;
  readonly focusedSegment: DurationSegment | null;
  readonly focusVisible: boolean;
  readonly rollDirection: "up" | "down" | null;
}

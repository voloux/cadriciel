import type { SemanticTone } from "@voloux/ui/tokens";

import type { ScheduleEvent } from "./schedule_event.js";

export interface ScheduleEventBlockProps {
  readonly event: ScheduleEvent;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly totalMinutesSpan: number;
  readonly gridHeight: number;
  readonly snapInterval: number;
  readonly leftPct: number;
  readonly widthPct: number;
  readonly eventTone: SemanticTone;
  readonly isHovered: boolean;
  readonly isRtl: boolean;
  readonly isWeekView: boolean;
  readonly dayCount: number;
  readonly reducedMotion: boolean;
  readonly eventHoverShadow: string | undefined;
  readonly prefix: string | undefined;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onSelect: (event: ScheduleEvent) => void;
  readonly onMoveEvent:
    | ((eventId: string, nextStartMinutes: number, nextDayIndex?: number) => void)
    | undefined;
  readonly onResizeEvent: ((eventId: string, nextDurationMinutes: number) => void) | undefined;
}

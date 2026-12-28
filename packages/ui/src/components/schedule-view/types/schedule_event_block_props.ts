import type { RefObject } from "react";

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
  /** What stands between the places for events on two neighboring days, in pixels. */
  readonly daySpacing: number;
  /** The area that scrolls when the days are wider than the schedule. */
  readonly daysRef: RefObject<unknown>;
  readonly blockRef: (node: unknown) => void;
  readonly reducedMotion: boolean;
  readonly eventHoverShadow: string | undefined;
  readonly prefix: string | undefined;
  readonly onMovingChange: (isMoving: boolean) => void;
  /** Runs before the keyboard moves the event to another day, where it is drawn anew. */
  readonly onLeaveDay: () => void;
  readonly onHoverIn: () => void;
  readonly onHoverOut: () => void;
  readonly onSelect: (event: ScheduleEvent) => void;
  readonly onMoveEvent:
    | ((eventId: string, nextStartMinutes: number, nextDayIndex?: number) => void)
    | undefined;
  readonly onResizeEvent: ((eventId: string, nextDurationMinutes: number) => void) | undefined;
}

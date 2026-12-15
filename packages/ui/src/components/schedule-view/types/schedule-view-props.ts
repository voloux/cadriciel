import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { ScheduleEvent } from "./schedule-event.js";
import type { ScheduleSlotRequest } from "./schedule-slot-request.js";
import type { ScheduleViewMode } from "./schedule-view-mode.js";

export interface ScheduleViewProps {
  readonly events: readonly ScheduleEvent[];
  readonly view?: ScheduleViewMode | undefined;
  readonly defaultView?: ScheduleViewMode | undefined;
  readonly startHour?: number | undefined;
  readonly endHour?: number | undefined;
  readonly slotHeight?: number | undefined;
  readonly snapIntervalMinutes?: number | undefined;
  readonly currentTimeMinutes?: number | undefined;
  readonly dayLabels?: readonly string[] | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onViewChange?: ((view: ScheduleViewMode) => void) | undefined;
  readonly onSelectEvent?: ((event: ScheduleEvent) => void) | undefined;
  readonly onCreateSlot?: ((slot: ScheduleSlotRequest) => void) | undefined;
  readonly onMoveEvent?:
    | ((eventId: string, nextStartMinutes: number, nextDayIndex?: number) => void)
    | undefined;
  readonly onResizeEvent?: ((eventId: string, nextDurationMinutes: number) => void) | undefined;
}

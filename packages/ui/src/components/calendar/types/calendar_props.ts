import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SemanticTone } from "@voloux/ui/tokens";

import type { CalendarEventMarker } from "./calendar_event_marker.js";
import type { CalendarView } from "./calendar_view.js";

export interface CalendarProps {
  readonly value?: string | null | undefined;
  readonly defaultValue?: string | null | undefined;
  readonly year?: number | undefined;
  readonly month?: number | undefined;
  readonly view?: CalendarView | undefined;
  readonly defaultView?: CalendarView | undefined;
  readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  readonly locale?: string | undefined;
  readonly calendar?: string | undefined;
  readonly timeZone?: string | undefined;
  readonly minDate?: string | undefined;
  readonly maxDate?: string | undefined;
  readonly disabledDates?: readonly string[] | undefined;
  readonly isDateDisabled?: ((isoDate: string) => boolean) | undefined;
  readonly disabled?: boolean | undefined;
  readonly events?: readonly CalendarEventMarker[] | undefined;
  readonly rangeStart?: string | null | undefined;
  readonly rangeEnd?: string | null | undefined;
  readonly hoverDate?: string | null | undefined;
  readonly tone?: SemanticTone | undefined;
  readonly todayDate?: string | undefined;
  readonly showTodayButton?: boolean | undefined;
  readonly hideHeader?: boolean | undefined;
  readonly embedded?: boolean | undefined;
  readonly disableSwipe?: boolean | undefined;
  /** Moves the focus to the selected day, or today, when the calendar appears. */
  readonly autoFocus?: boolean | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onSelectDate?: ((isoDate: string) => void) | undefined;
  readonly onHoverDate?: ((isoDate: string | null) => void) | undefined;
  readonly onDayPointerDown?: ((isoDate: string) => void) | undefined;
  readonly onDayPointerEnter?: ((isoDate: string) => void) | undefined;
  readonly onDayPointerUp?: ((isoDate: string) => void) | undefined;
  readonly onMonthChange?: ((year: number, month: number) => void) | undefined;
  readonly onViewChange?: ((view: CalendarView) => void) | undefined;
}

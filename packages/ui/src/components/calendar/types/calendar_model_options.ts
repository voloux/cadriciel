import type { CalendarView } from "./calendar_view.js";

export interface CalendarModelOptions {
  readonly value?: string | null | undefined;
  readonly defaultValue?: string | null | undefined;
  readonly year?: number | undefined;
  readonly month?: number | undefined;
  readonly view?: CalendarView | undefined;
  readonly defaultView?: CalendarView | undefined;
  readonly firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly todayDate?: string | undefined;
  readonly timeZone?: string | undefined;
  readonly minDate?: string | undefined;
  readonly maxDate?: string | undefined;
  readonly disabledDates?: readonly string[] | undefined;
  readonly isDateDisabled?: ((isoDate: string) => boolean) | undefined;
  readonly rangeStart?: string | null | undefined;
  readonly rangeEnd?: string | null | undefined;
  readonly hoverDate?: string | null | undefined;
}

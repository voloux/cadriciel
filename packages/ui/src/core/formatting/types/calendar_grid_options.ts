export interface CalendarGridOptions {
  readonly year: number;
  readonly month: number;
  readonly view?: "month" | "year" | "decade" | undefined;
  readonly firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  readonly rangeStart?: string | null | undefined;
  readonly rangeEnd?: string | null | undefined;
  readonly hoverDate?: string | null | undefined;
}

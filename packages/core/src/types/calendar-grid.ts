export interface CalendarGrid {
  readonly view: "month" | "year" | "decade";
  readonly year: number;
  readonly month: number;
  readonly firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  readonly cells: ReadonlyArray<{
    readonly isoDate: string;
    readonly year: number;
    readonly month: number;
    readonly day: number;
    readonly isCurrentMonth: boolean;
    readonly isRangeStart: boolean;
    readonly isRangeEnd: boolean;
    readonly isInRange: boolean;
  }>;
  readonly normalizedRange: {
    readonly start: string | null;
    readonly end: string | null;
    readonly swapped: boolean;
  };
}

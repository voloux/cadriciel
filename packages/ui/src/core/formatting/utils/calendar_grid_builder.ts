import type { CalendarGrid } from "../types/calendar_grid.js";
import type { CalendarGridOptions } from "../types/calendar_grid_options.js";

export class CalendarGridBuilder {
  static createCalendarGrid(options: CalendarGridOptions): CalendarGrid {
    const view = options.view ?? "month";
    const firstDayOfWeek = options.firstDayOfWeek ?? 0;

    let effectiveStart = options.rangeStart ?? null;
    let effectiveEnd = options.rangeEnd ?? options.hoverDate ?? null;
    let swapped = false;

    if (effectiveStart !== null && effectiveEnd !== null && effectiveEnd < effectiveStart) {
      const temp = effectiveStart;
      effectiveStart = effectiveEnd;
      effectiveEnd = temp;
      swapped = true;
    }

    const makeCell = (
      year: number,
      monthIndex: number,
      day: number,
      isCurrentMonth: boolean,
    ): CalendarGrid["cells"][number] => {
      const isoDate = CalendarGridBuilder.#formatIsoDate(year, monthIndex, day);
      const isRangeStart = effectiveStart !== null && isoDate === effectiveStart;
      const isRangeEnd = effectiveEnd !== null && isoDate === effectiveEnd;
      const isInRange =
        effectiveStart !== null &&
        effectiveEnd !== null &&
        isoDate >= effectiveStart &&
        isoDate <= effectiveEnd;

      return {
        isoDate,
        year,
        month: monthIndex,
        day,
        isCurrentMonth,
        isRangeStart,
        isRangeEnd,
        isInRange,
      };
    };

    const cells: Array<CalendarGrid["cells"][number]> = [];

    if (view === "year") {
      for (let m = 0; m < 12; m += 1) {
        cells.push(makeCell(options.year, m, 1, m === options.month));
      }
    } else if (view === "decade") {
      const decadeStart = Math.floor(options.year / 10) * 10;
      for (let y = decadeStart - 1; y <= decadeStart + 10; y += 1) {
        const inDecade = y >= decadeStart && y < decadeStart + 10;
        cells.push(makeCell(y, 0, 1, inDecade));
      }
    } else {
      const firstOfMonthDay = new Date(Date.UTC(options.year, options.month, 1)).getUTCDay();
      const leadingDays = (firstOfMonthDay - firstDayOfWeek + 7) % 7;
      const prevMonthDate = new Date(Date.UTC(options.year, options.month - 1, 1));
      const prevYear = prevMonthDate.getUTCFullYear();
      const prevMonth = prevMonthDate.getUTCMonth();
      const prevDaysCount = CalendarGridBuilder.#daysInMonth(prevYear, prevMonth);

      for (let i = leadingDays - 1; i >= 0; i -= 1) {
        cells.push(makeCell(prevYear, prevMonth, prevDaysCount - i, false));
      }

      const currentDays = CalendarGridBuilder.#daysInMonth(options.year, options.month);
      for (let day = 1; day <= currentDays; day += 1) {
        cells.push(makeCell(options.year, options.month, day, true));
      }

      const nextMonthDate = new Date(Date.UTC(options.year, options.month + 1, 1));
      const nextYear = nextMonthDate.getUTCFullYear();
      const nextMonth = nextMonthDate.getUTCMonth();
      let nextDay = 1;
      while (cells.length < 42) {
        cells.push(makeCell(nextYear, nextMonth, nextDay, false));
        nextDay += 1;
      }
    }

    return {
      view,
      year: options.year,
      month: options.month,
      firstDayOfWeek,
      cells,
      normalizedRange: { start: effectiveStart, end: effectiveEnd, swapped },
    };
  }

  static #pad2(value: number): string {
    return value < 10 ? `0${String(value)}` : String(value);
  }

  static #formatIsoDate(year: number, monthIndex: number, day: number): string {
    return `${String(year).padStart(4, "0")}-${CalendarGridBuilder.#pad2(monthIndex + 1)}-${CalendarGridBuilder.#pad2(day)}`;
  }

  static #daysInMonth(year: number, monthIndex: number): number {
    return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  }

  createCalendarGrid(options: CalendarGridOptions): CalendarGrid {
    return CalendarGridBuilder.createCalendarGrid(options);
  }
}

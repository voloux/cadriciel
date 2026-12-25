import { LocaleNumberParser } from "@voloux/ui/core";

import { parseIsoDate } from "./parse_iso_date.js";
import { resolveOrderedWeekdays } from "./resolve_ordered_weekdays.js";

import type { CalendarView } from "../types/calendar_view.js";

export class CalendarLocaleFormatter {
  static formatHeaderLabel(options: {
    readonly year: number;
    readonly month: number;
    readonly view: CalendarView;
    readonly locale: string;
    readonly calendar?: string | undefined;
    readonly timeZone?: string | undefined;
    readonly fallback: string;
  }): string {
    const { year, month, view, locale, calendar, timeZone, fallback } = options;
    const isDefaultEnGregory =
      locale.toLowerCase().startsWith("en") &&
      (calendar === undefined || calendar === "gregory") &&
      timeZone === undefined;
    if (isDefaultEnGregory) {
      return fallback;
    }

    const tz = timeZone ?? "UTC";
    try {
      if (view === "decade") {
        const decadeStart = Math.floor(year / 10) * 10;
        if (calendar === undefined || calendar === "gregory") {
          return `${String(decadeStart)}–${String(decadeStart + 9)}`;
        }
        const fmt = new Intl.DateTimeFormat(locale, { year: "numeric", calendar, timeZone: tz });
        const startText = fmt.format(new Date(Date.UTC(decadeStart, 5, 15, 12)));
        const endText = fmt.format(new Date(Date.UTC(decadeStart + 9, 5, 15, 12)));
        return `${startText}–${endText}`;
      }
      if (view === "year") {
        const fmt = new Intl.DateTimeFormat(locale, { year: "numeric", calendar, timeZone: tz });
        return fmt.format(new Date(Date.UTC(year, 5, 15, 12)));
      }
      const fmt = new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        calendar,
        timeZone: tz,
      });
      return fmt.format(new Date(Date.UTC(year, month, 15, 12)));
    } catch {
      return fallback;
    }
  }

  static formatMonthShort(
    year: number,
    month: number,
    locale: string,
    calendar?: string,
    timeZone?: string,
  ): string {
    try {
      const fmt = new Intl.DateTimeFormat(locale, {
        month: "short",
        calendar,
        timeZone: timeZone ?? "UTC",
      });
      return fmt.format(new Date(Date.UTC(year, month, 15, 12)));
    } catch {
      return String(month + 1);
    }
  }

  static formatDayNumber(
    isoDate: string,
    fallbackDay: number,
    locale: string,
    calendar?: string,
    timeZone?: string,
  ): string {
    const isDefaultGregory =
      locale.toLowerCase().startsWith("en") &&
      (calendar === undefined || calendar === "gregory") &&
      timeZone === undefined;
    if (isDefaultGregory) {
      return String(fallbackDay);
    }
    const parsed = parseIsoDate(isoDate);
    if (parsed === null) {
      return String(fallbackDay);
    }
    try {
      const fmt = new Intl.DateTimeFormat(locale, {
        day: "numeric",
        calendar,
        timeZone: timeZone ?? "UTC",
      });
      return fmt.format(new Date(Date.UTC(parsed.year, parsed.month, parsed.day, 12)));
    } catch {
      return String(fallbackDay);
    }
  }

  static formatWeekdays(
    firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6,
    locale: string,
  ): readonly string[] {
    if (locale.toLowerCase().startsWith("en")) {
      return resolveOrderedWeekdays(firstDayOfWeek);
    }
    try {
      const fmt = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
      // 2026-01-04 is a Sunday (UTC day 0)
      const labels: string[] = [];
      for (let i = 0; i < 7; i += 1) {
        const dayIndex = (firstDayOfWeek + i) % 7;
        labels.push(fmt.format(new Date(Date.UTC(2026, 0, 4 + dayIndex, 12))));
      }
      return labels;
    } catch {
      return resolveOrderedWeekdays(firstDayOfWeek);
    }
  }

  /** Read from a formatted date, because React Native cannot split dates into parts on iOS. */
  static resolveDateSegmentOrder(locale: string): ReadonlyArray<"month" | "day" | "year"> {
    const segments: Array<"month" | "day" | "year"> = ["month", "day", "year"];
    try {
      const sample = new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        calendar: "gregory",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(2044, 10, 22, 12)));
      const text = LocaleNumberParser.normalizeUnicodeDigits(sample);
      const places = {
        month: text.indexOf("11"),
        day: text.indexOf("22"),
        year: text.indexOf("2044"),
      };
      if (!Object.values(places).includes(-1)) {
        segments.sort((a, b) => places[a] - places[b]);
      }
    } catch {
      // An unknown locale keeps the default order.
    }
    return segments;
  }
}

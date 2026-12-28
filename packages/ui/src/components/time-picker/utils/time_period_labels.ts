import { LocaleNumberParser } from "@voloux/ui/core";

/** What a language adds to a time of the 12-hour clock, such as "AM" and "PM". */
export class TimePeriodLabels {
  static resolve(locale: string): Readonly<Record<"AM" | "PM", string>> {
    const morning = TimePeriodLabels.#readAround(9, locale);
    const afternoon = TimePeriodLabels.#readAround(15, locale);
    return {
      AM: TimePeriodLabels.#pickOwn(morning, afternoon) ?? "AM",
      PM: TimePeriodLabels.#pickOwn(afternoon, morning) ?? "PM",
    };
  }

  /** What only this half of the day has, such as "午前" of "午前9時" beside "午後3時". */
  static #pickOwn(texts: readonly string[], others: readonly string[]): string | undefined {
    const own = texts.filter((text, index) => text !== others[index]).join(" ");
    return own.length > 0 ? own : undefined;
  }

  /** The texts before and after the hour, without a unit that a 24-hour clock has too ("Uhr"). */
  static #readAround(hour: number, locale: string): readonly string[] {
    const [before = "", after = ""] = TimePeriodLabels.#split(hour, locale, true);
    const [, unit = ""] = TimePeriodLabels.#split(hour, locale, false);
    const rest = after.startsWith(unit) ? after.slice(unit.length) : after;
    // Letters without a space belong to the number, as in Kurdish.
    return [before.trim(), rest.replace(/^\p{L}+\s/u, "").trim()];
  }

  static #split(hour: number, locale: string, hour12: boolean): readonly string[] {
    try {
      // `formatToParts` would name the parts, but React Native does not have it.
      const time = new Intl.DateTimeFormat(locale, { hour: "numeric", hour12, timeZone: "UTC" });
      const text = time.format(Date.UTC(1970, 0, 1, hour));
      return LocaleNumberParser.normalizeUnicodeDigits(text).split(/[0-9]+/u);
    } catch {
      // An unknown language.
      return [];
    }
  }
}

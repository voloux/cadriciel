import { formatIsoDate } from "./format_iso_date.js";

/** Finds the day in a time zone. It keeps the formats, as making them takes most of the time. */
export class ZonedDayResolver {
  static readonly #formats = new Map<string, readonly Intl.DateTimeFormat[]>();

  /** The day that a moment falls on in a time zone, or `null` when the zone is not known. */
  static resolve(moment: Date, timeZone: string): string | null {
    try {
      const [year = 0, month = 0, day = 0] = ZonedDayResolver.#readFormats(timeZone).map((format) =>
        Number(format.format(moment)),
      );
      return formatIsoDate(year, month - 1, day);
    } catch {
      return null;
    }
  }

  static #readFormats(timeZone: string): readonly Intl.DateTimeFormat[] {
    const known = ZonedDayResolver.#formats.get(timeZone);
    if (known !== undefined) {
      return known;
    }
    // One part at a time, because React Native cannot split dates into parts on iOS.
    const formats = [{ year: "numeric" }, { month: "numeric" }, { day: "numeric" }] as const;
    const made = formats.map(
      (part) => new Intl.DateTimeFormat("en-US", { ...part, calendar: "gregory", timeZone }),
    );
    ZonedDayResolver.#formats.set(timeZone, made);
    return made;
  }
}

import { formatIsoDate } from "./format_iso_date.js";

/** The day that a moment falls on in a time zone, or `null` when the zone is not known. */
export function resolveZonedIsoDate(moment: Date, timeZone: string): string | null {
  // One part at a time, because React Native cannot split dates into parts on iOS.
  const readPart = (part: Intl.DateTimeFormatOptions): number =>
    Number(
      new Intl.DateTimeFormat("en-US", { ...part, calendar: "gregory", timeZone }).format(moment),
    );
  try {
    return formatIsoDate(
      readPart({ year: "numeric" }),
      readPart({ month: "numeric" }) - 1,
      readPart({ day: "numeric" }),
    );
  } catch {
    return null;
  }
}

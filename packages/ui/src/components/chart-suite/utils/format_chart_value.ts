import { LocaleNumberParser } from "@voloux/ui/core";

/** The number in the language of the app, without the last digits that computers make up. */
export function formatChartValue(value: number, locale?: string): string {
  if (!Number.isFinite(value)) {
    return "\u2014";
  }
  return LocaleNumberParser.formatNumber(
    value,
    locale,
    Number.isInteger(value) ? undefined : { maximumSignificantDigits: 15 },
  );
}

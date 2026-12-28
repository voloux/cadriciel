import { LocaleNumberParser } from "@voloux/ui/core";

/**
 * Parses a formatted or freeform currency string into integer minor units, with the signs and
 * digits of a language. In English, "12.50" and "12,50" are decimals (comma-decimal keyboards emit
 * ","), while "1,250", "1,234,567", and "1.234.567,89" carry grouping separators.
 */
export function parseCurrencyToMinorUnits(
  raw: string,
  minorUnitExponent: number,
  allowNegative: boolean,
  locale = "en-US",
): number | undefined {
  if (raw.trim().length === 0) {
    return 0;
  }
  const amount = LocaleNumberParser.parseNumber(raw, locale);
  if (amount === null) {
    return undefined;
  }
  const minorUnits = Math.round(Math.abs(amount) * 10 ** minorUnitExponent);
  return amount < 0 && allowNegative && minorUnits > 0 ? -minorUnits : minorUnits;
}

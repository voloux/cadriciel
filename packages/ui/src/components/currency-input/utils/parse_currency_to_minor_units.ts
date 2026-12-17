/**
 * Parses a formatted or freeform currency string into integer minor units. Both "12.50" and "12,50"
 * are decimals (comma-decimal keyboards and the iOS decimal pad emit ","), while "1,250",
 * "1,234,567", and "1.234.567,89" carry grouping separators.
 */
export function parseCurrencyToMinorUnits(
  raw: string,
  minorUnitExponent: number,
  allowNegative: boolean,
): number | undefined {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return 0;
  }

  const isParenthesizedNegative = trimmed.startsWith("(") && trimmed.endsWith(")");
  const hasLeadingMinus = trimmed.includes("-");
  const isNegative = (isParenthesizedNegative || hasLeadingMinus) && allowNegative;

  const digitsAndSep = trimmed.replaceAll(/[^0-9.,]/g, "");
  const dots = digitsAndSep.split(".").length - 1;
  const commas = digitsAndSep.split(",").length - 1;
  let cleaned: string;
  if (commas === 0) {
    cleaned = dots > 1 ? digitsAndSep.replaceAll(".", "") : digitsAndSep;
  } else if (dots === 0) {
    const digitsAfterComma = digitsAndSep.length - digitsAndSep.lastIndexOf(",") - 1;
    const isGrouping = commas > 1 || (digitsAfterComma === 3 && !digitsAndSep.startsWith(","));
    cleaned = isGrouping ? digitsAndSep.replaceAll(",", "") : digitsAndSep.replace(",", ".");
  } else if (digitsAndSep.lastIndexOf(",") > digitsAndSep.lastIndexOf(".")) {
    const withoutGrouping = digitsAndSep.replaceAll(".", "");
    cleaned = commas > 1 ? withoutGrouping.replaceAll(",", "") : withoutGrouping.replace(",", ".");
  } else {
    const withoutGrouping = digitsAndSep.replaceAll(",", "");
    cleaned = dots > 1 ? withoutGrouping.replaceAll(".", "") : withoutGrouping;
  }

  if (cleaned.length === 0 || cleaned === ".") {
    return undefined;
  }

  const numeric = Number(cleaned);
  if (!Number.isFinite(numeric)) {
    return undefined;
  }

  const multiplier = 10 ** minorUnitExponent;
  const minor = Math.round(numeric * multiplier);
  if (isNegative && minor > 0) {
    return -minor;
  }
  return minor;
}

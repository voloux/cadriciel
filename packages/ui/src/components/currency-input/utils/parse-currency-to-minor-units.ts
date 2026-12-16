function countOccurrences(text: string, char: string): number {
  return text.split(char).length - 1;
}

/**
 * Reduces a digits/"."/"," string to a plain "." decimal. Both "12.50" and "12,50" are decimals
 * (comma-decimal keyboards and the iOS decimal pad emit ","), while "1,250", "1,234,567" and
 * "1.234.567,89" carry grouping separators.
 */
function normalizeSeparators(text: string): string {
  const dots = countOccurrences(text, ".");
  const commas = countOccurrences(text, ",");
  if (commas === 0) {
    return dots > 1 ? text.replaceAll(".", "") : text;
  }
  if (dots === 0) {
    const digitsAfterComma = text.length - text.lastIndexOf(",") - 1;
    const isGrouping = commas > 1 || (digitsAfterComma === 3 && !text.startsWith(","));
    return isGrouping ? text.replaceAll(",", "") : text.replace(",", ".");
  }
  // Both present: whichever comes last is the decimal separator, the other is grouping.
  if (text.lastIndexOf(",") > text.lastIndexOf(".")) {
    const withoutGrouping = text.replaceAll(".", "");
    return commas > 1 ? withoutGrouping.replaceAll(",", "") : withoutGrouping.replace(",", ".");
  }
  const withoutGrouping = text.replaceAll(",", "");
  return dots > 1 ? withoutGrouping.replaceAll(".", "") : withoutGrouping;
}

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

  const cleaned = normalizeSeparators(trimmed.replaceAll(/[^0-9.,]/g, ""));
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

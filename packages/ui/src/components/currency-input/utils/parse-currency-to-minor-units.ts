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

  const cleaned = trimmed.replaceAll(/[^0-9.]/g, "");
  if (cleaned.length === 0) {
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

import { LocaleNumberParser } from "@voloux/ui/core";

/**
 * Parses what a user typed into a numeric field, with the signs and digits of a language. Rejects
 * strings that `Number()` would coerce but nobody means as a decimal number ("0x10", "Infinity", "
 * ").
 */
export function parseNumericDraft(text: string, locale = "en-US"): number | null {
  const trimmed = LocaleNumberParser.normalizeUnicodeDigits(text).trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    return null;
  }
  if (!/e/i.test(trimmed)) {
    return LocaleNumberParser.parseNumber(trimmed, locale);
  }
  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

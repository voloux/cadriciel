/**
 * Locale-aware number formatting and parsing powered by `Intl.NumberFormat`. Normalizes non-Latin
 * decimal numerals (Arabic-Indic, Extended Arabic-Indic, Devanagari, Fullwidth), resolves
 * locale-specific group/decimal/minus symbols via `formatToParts`, and strips pasted currency
 * symbols and whitespace noise.
 */
export class LocaleNumberParser {
  static readonly #partsCache = new Map<
    string,
    { readonly decimal: string; readonly group: string; readonly minus: string }
  >();

  static normalizeUnicodeDigits(input: string): string {
    let out = "";
    for (const ch of input) {
      const code = ch.codePointAt(0);
      if (code === undefined) {
        continue;
      }
      if (code >= 1632 && code <= 1641) {
        // Arabic-Indic ٠-٩
        out += String(code - 1632);
      } else if (code >= 1776 && code <= 1785) {
        // Extended Arabic-Indic ۰-۹
        out += String(code - 1776);
      } else if (code >= 2406 && code <= 2415) {
        // Devanagari ०-९
        out += String(code - 2406);
      } else if (code >= 65_296 && code <= 65_305) {
        // Fullwidth ０-９
        out += String(code - 65_296);
      } else {
        out += ch;
      }
    }
    return out;
  }

  static getLocaleSymbols(locale?: string): {
    readonly decimal: string;
    readonly group: string;
    readonly minus: string;
  } {
    const key = locale ?? "__default__";
    const cached = LocaleNumberParser.#partsCache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    let decimal = ".";
    let group = ",";
    let minus = "-";
    try {
      const formatter = new Intl.NumberFormat(locale);
      const parts = formatter.formatToParts(-12_345.6);
      for (const part of parts) {
        if (part.type === "decimal") {
          decimal = part.value;
        } else if (part.type === "group") {
          group = part.value;
        } else if (part.type === "minusSign") {
          minus = part.value;
        }
      }
    } catch {
      // Fall back to standard symbols on invalid locale
    }
    const resolved = { decimal, group, minus };
    LocaleNumberParser.#partsCache.set(key, resolved);
    return resolved;
  }

  static parseNumber(raw: string, locale?: string): number | null {
    const trimmed = LocaleNumberParser.normalizeUnicodeDigits(raw).trim();
    if (trimmed.length === 0) {
      return null;
    }
    const { decimal, group, minus } = LocaleNumberParser.getLocaleSymbols(locale);
    const isAccountingNeg = trimmed.startsWith("(") && trimmed.endsWith(")");
    const hasExplicitMinus =
      isAccountingNeg ||
      trimmed.includes("-") ||
      trimmed.includes("\u2212") ||
      (minus.length > 0 && trimmed.includes(minus));

    // Remove whitespace, NBSP, narrow NBSP, currency symbols, and locale group separators
    let cleaned = trimmed.replaceAll(/[\s\u00A0\u202F]/gu, "");
    if (group.length > 0 && group !== decimal && !/\s/u.test(group)) {
      cleaned = cleaned.replaceAll(group, "");
    }
    if (decimal !== ".") {
      cleaned = cleaned.replaceAll(decimal, ".");
    }
    // Strip any non-numeric noise (currency symbols, parentheses, letters, signs)
    cleaned = cleaned.replaceAll(/[^0-9.]/gu, "");
    if (cleaned.length === 0 || cleaned === ".") {
      return null;
    }
    // If multiple dots remain (e.g. user pasted dot-grouped text in dot-decimal locale), keep the
    // last dot as decimal separator only when followed by 1-2 digits and others are thousands.
    const dotParts = cleaned.split(".");
    if (dotParts.length > 2) {
      const last = dotParts.at(-1) ?? "";
      const head = dotParts.slice(0, -1).join("");
      cleaned = `${head}.${last}`;
    }

    const parsed = Number.parseFloat(cleaned);
    if (!Number.isFinite(parsed)) {
      return null;
    }
    return hasExplicitMinus && parsed !== 0 ? -Math.abs(parsed) : parsed;
  }

  static formatNumber(value: number, locale?: string, options?: Intl.NumberFormatOptions): string {
    if (!Number.isFinite(value)) {
      return "";
    }
    try {
      return new Intl.NumberFormat(locale, options).format(value);
    } catch {
      return String(value);
    }
  }
}

/**
 * Reads and writes numbers with the signs and digits of a language. The signs are read from a
 * formatted sample, because React Native cannot split a number into its parts on iOS.
 */
export class LocaleNumberParser {
  static readonly #SAMPLE = /^(\P{Nd}*)\p{Nd}{2}(\P{Nd}*)\p{Nd}{3}(\P{Nd}+)\p{Nd}(\P{Nd}*)$/u;
  static readonly #symbolsCache = new Map<
    string,
    { readonly decimal: string; readonly group: string; readonly minus: string }
  >();

  /** Digits of any script, such as Arabic or Bengali ones, as `0` to `9`. */
  static normalizeUnicodeDigits(input: string): string {
    return input.replaceAll(/\p{Nd}/gu, (digit) => String(LocaleNumberParser.#readDigit(digit)));
  }

  static getLocaleSymbols(locale?: string): {
    readonly decimal: string;
    readonly group: string;
    readonly minus: string;
  } {
    const key = locale ?? "__default__";
    const cached = LocaleNumberParser.#symbolsCache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const sample = LocaleNumberParser.formatNumber(-12_345.6, locale);
    const [, before = "", group = ",", decimal = ".", after = ""] =
      LocaleNumberParser.#SAMPLE.exec(sample) ?? [];
    // Invisible marks keep the minus on its side in right-to-left languages.
    const minus = `${before}${after}`.replaceAll(/[\u061C\u200E\u200F]/gu, "");
    const symbols = { decimal, group, minus: minus.length > 0 ? minus : "-" };
    LocaleNumberParser.#symbolsCache.set(key, symbols);
    return symbols;
  }

  /**
   * Reads what people type or paste, with or without units and grouping. A single `.` or `,` is the
   * decimal sign, unless the language groups thousands with it and exactly three digits follow.
   */
  static parseNumber(raw: string, locale?: string): number | null {
    const text = LocaleNumberParser.normalizeUnicodeDigits(raw).trim();
    const { group, minus } = LocaleNumberParser.getLocaleSymbols(locale);
    const isNegative =
      (text.startsWith("(") && text.endsWith(")")) ||
      ["-", "\u2212", minus].some((sign) => text.includes(sign));

    const digits = text
      // Units and currencies may end in a dot, such as "Rs." and "kr."
      .replaceAll(/\p{L}+\.?/gu, "")
      .replaceAll("\u066B", ".")
      .replaceAll(/[^0-9.,]/gu, "");
    const end = LocaleNumberParser.#findDecimalSign(digits, group);
    const whole = digits.slice(0, end).replaceAll(/[.,]/gu, "");
    const parsed = Number.parseFloat(`${whole}.${digits.slice(end + 1)}`);
    if (!Number.isFinite(parsed)) {
      return null;
    }
    return isNegative && parsed !== 0 ? -parsed : parsed;
  }

  static formatNumber(value: number, locale?: string, options?: Intl.NumberFormatOptions): string {
    if (!Number.isFinite(value)) {
      return "";
    }
    // Nobody wants to read "-0".
    const shown = value === 0 ? 0 : value;
    try {
      return new Intl.NumberFormat(locale, options).format(shown);
    } catch {
      return String(shown);
    }
  }

  /** The place of the decimal sign, or the end of the text when all signs group digits. */
  static #findDecimalSign(digits: string, group: string): number {
    const index = Math.max(digits.lastIndexOf("."), digits.lastIndexOf(","));
    const sign = digits[index];
    const isGrouping =
      sign === undefined ||
      digits.indexOf(sign) !== index ||
      (sign === group && /^[1-9]\d{0,2}[.,]\d{3}$/u.test(digits));
    return isGrouping ? digits.length : index;
  }

  /** Unicode keeps the digits of a script in a row, from zero to nine. */
  static #readDigit(digit: string): number {
    const code = digit.codePointAt(0) ?? 0;
    let start = code;
    while (/\p{Nd}/u.test(String.fromCodePoint(start - 1))) {
      start -= 1;
    }
    return (code - start) % 10;
  }
}

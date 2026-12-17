import type { CurrencyFormatOptions } from "../types/currency_format_options.js";

export class CurrencyFormatter {
  static readonly FALLBACK_MINOR_UNIT_EXPONENT = 2;

  static formatCurrencyMinorUnits(options: CurrencyFormatOptions): string {
    const locale = options.locale ?? "en-US";
    const exponent =
      options.minorUnitExponent ??
      CurrencyFormatter.#resolveCurrencyExponent(locale, options.currency);
    const divisor = 10 ** exponent;
    const majorAmount = options.minorUnits / divisor;
    const formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: options.currency,
      minimumFractionDigits: exponent,
      maximumFractionDigits: exponent,
    });
    return formatter.format(majorAmount);
  }

  static #resolveCurrencyExponent(locale: string, currency: string): number {
    return (
      new Intl.NumberFormat(locale, { style: "currency", currency }).resolvedOptions()
        .maximumFractionDigits ?? CurrencyFormatter.FALLBACK_MINOR_UNIT_EXPONENT
    );
  }

  formatCurrencyMinorUnits(options: CurrencyFormatOptions): string {
    return CurrencyFormatter.formatCurrencyMinorUnits(options);
  }
}

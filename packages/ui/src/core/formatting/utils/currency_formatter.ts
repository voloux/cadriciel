import { LocaleNumberParser } from "./locale_number_parser.js";

import type { CurrencyFormatOptions } from "../types/currency_format_options.js";

export class CurrencyFormatter {
  static readonly FALLBACK_MINOR_UNIT_EXPONENT = 2;

  static formatCurrencyMinorUnits(options: CurrencyFormatOptions): string {
    const locale = options.locale ?? "en-US";
    const exponent =
      options.minorUnitExponent ?? CurrencyFormatter.resolveMinorUnitExponent(options.currency);
    const majorAmount = options.minorUnits / 10 ** exponent;
    const digits = { minimumFractionDigits: exponent, maximumFractionDigits: exponent };
    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: options.currency,
        ...digits,
      }).format(majorAmount);
    } catch {
      // Codes that are no currencies of a country, such as "USDT", are shown as they are.
      const amount = LocaleNumberParser.formatNumber(majorAmount, locale, digits);
      return `${amount}\u00A0${options.currency}`.trim();
    }
  }

  /** How many digits the smallest unit of a currency takes: 2 for cents, 0 for yen. */
  static resolveMinorUnitExponent(currency: string): number {
    try {
      const { maximumFractionDigits } = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
      }).resolvedOptions();
      return maximumFractionDigits ?? CurrencyFormatter.FALLBACK_MINOR_UNIT_EXPONENT;
    } catch {
      return CurrencyFormatter.FALLBACK_MINOR_UNIT_EXPONENT;
    }
  }

  formatCurrencyMinorUnits(options: CurrencyFormatOptions): string {
    return CurrencyFormatter.formatCurrencyMinorUnits(options);
  }
}

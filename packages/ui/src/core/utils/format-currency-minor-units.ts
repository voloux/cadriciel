const FALLBACK_MINOR_UNIT_EXPONENT = 2;

function resolveCurrencyExponent(locale: string, currency: string): number {
  // ISO 4217 minor units differ per currency (JPY 0, USD 2, KWD 3); Intl knows the table.
  return (
    new Intl.NumberFormat(locale, { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? FALLBACK_MINOR_UNIT_EXPONENT
  );
}

export function formatCurrencyMinorUnits(options: {
  readonly minorUnits: number;
  readonly currency: string;
  readonly locale?: string | undefined;
  readonly minorUnitExponent?: number | undefined;
}): string {
  const locale = options.locale ?? "en-US";
  const exponent = options.minorUnitExponent ?? resolveCurrencyExponent(locale, options.currency);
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

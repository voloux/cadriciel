export function formatCurrencyMinorUnits(options: {
  readonly minorUnits: number;
  readonly currency: string;
  readonly locale?: string | undefined;
  readonly minorUnitExponent?: number | undefined;
}): string {
  const exponent = options.minorUnitExponent ?? 2;
  const divisor = 10 ** exponent;
  const majorAmount = options.minorUnits / divisor;
  const formatter = new Intl.NumberFormat(options.locale ?? "en-US", {
    style: "currency",
    currency: options.currency,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  });
  return formatter.format(majorAmount);
}

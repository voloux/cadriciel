import { formatCurrencyMinorUnits } from "@voloux/ui/core";

export function formatTierPrice(amount: number, currency: string, locale: string): string {
  const isWhole = Number.isInteger(amount);
  return formatCurrencyMinorUnits({
    minorUnits: isWhole ? amount : Math.round(amount * 100),
    currency,
    locale,
    minorUnitExponent: isWhole ? 0 : 2,
  });
}

export interface CurrencyFormatOptions {
  readonly minorUnits: number;
  readonly currency: string;
  readonly locale?: string | undefined;
  readonly minorUnitExponent?: number | undefined;
}

export interface CurrencyInputSyncOptions {
  readonly controlledMinorUnits: boolean;
  readonly minorUnits?: number | undefined;
  readonly controlledCurrency: boolean;
  readonly currency?: string | undefined;
  /** Digits of the smallest unit; the currency's own by default. */
  readonly exponent?: number | undefined;
  readonly allowNegative: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  readonly onChangeMinorUnits?: ((minorUnits: number) => void) | undefined;
  readonly onCurrencyChange?: ((currency: string) => void) | undefined;
}

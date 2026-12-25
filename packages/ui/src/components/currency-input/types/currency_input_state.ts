export interface CurrencyInputState {
  readonly minorUnits: number;
  readonly controlledMinorUnits: boolean;
  readonly currency: string;
  readonly controlledCurrency: boolean;
  readonly draftText: string | undefined;
  readonly focused: boolean;
  readonly hovered: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
  readonly invalid: boolean;
  readonly exponent: number;
  readonly allowNegative: boolean;
  readonly locale: string;
}

export interface FormFieldState<TValue> {
  readonly value: TValue;
  readonly controlled: boolean;
  readonly focused: boolean;
  readonly hovered: boolean;
  readonly dirty: boolean;
  readonly touched: boolean;
  readonly invalid: boolean;
  readonly disabled: boolean;
  readonly readOnly: boolean;
}

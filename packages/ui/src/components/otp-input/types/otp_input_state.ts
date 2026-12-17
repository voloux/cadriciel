export interface OtpInputState {
  readonly value: string;
  readonly controlled: boolean;
  readonly length: number;
  readonly alphanumeric: boolean;
  readonly focusedIndex: number | null;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly cells: readonly string[];
}

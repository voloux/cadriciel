export interface TextFieldSyncOptions {
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onClear?: (() => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
}

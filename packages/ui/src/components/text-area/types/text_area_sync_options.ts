export interface TextAreaSyncOptions {
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onSubmitShortcut?: ((value: string) => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
}

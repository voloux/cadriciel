export interface SearchInputSyncOptions {
  readonly controlled: boolean;
  readonly value?: string | undefined;
  readonly disabled: boolean;
  readonly invalid: boolean;
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onSearch?: ((query: string) => void) | undefined;
  readonly onClear?: (() => void) | undefined;
  readonly onFocus?: (() => void) | undefined;
  readonly onBlur?: (() => void) | undefined;
}

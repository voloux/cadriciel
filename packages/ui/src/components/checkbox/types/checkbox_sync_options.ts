export interface CheckboxSyncOptions {
  readonly controlled: boolean;
  readonly checked?: boolean | undefined;
  readonly indeterminate?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly onCheckedChange?: ((checked: boolean) => void) | undefined;
}

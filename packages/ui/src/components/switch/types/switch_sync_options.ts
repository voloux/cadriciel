export interface SwitchSyncOptions {
  readonly controlled: boolean;
  readonly checked?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly onCheckedChange?: ((checked: boolean) => void) | undefined;
}

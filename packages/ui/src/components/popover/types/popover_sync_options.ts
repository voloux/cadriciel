export interface PopoverSyncOptions {
  readonly controlledOpen?: boolean | undefined;
  readonly closeOnEscape: boolean;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
}

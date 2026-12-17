export interface DropdownMenuSyncOptions {
  readonly controlledOpen?: boolean | undefined;
  readonly disabled: boolean;
  readonly onOpenChange?: ((open: boolean) => void) | undefined;
  readonly onSelect?: ((itemId: string) => void) | undefined;
}

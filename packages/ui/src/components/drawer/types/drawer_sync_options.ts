import type { OpenChangeDetails } from "@voloux/ui/core";

export interface DrawerSyncOptions {
  readonly open: boolean;
  readonly closeOnBackdrop: boolean;
  readonly closeOnEscape: boolean;
  readonly doubleTapWindowMs: number;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
}

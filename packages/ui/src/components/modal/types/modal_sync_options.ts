import type { OpenChangeDetails } from "@voloux/ui/core";

export interface ModalSyncOptions {
  readonly open: boolean;
  readonly closeOnBackdrop: boolean;
  readonly closeOnEscape: boolean;
  readonly draggable: boolean;
  readonly doubleTapWindowMs: number;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
}

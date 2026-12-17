import type { OpenChangeDetails } from "@voloux/ui/core";

export interface AlertDialogSyncOptions {
  readonly open: boolean;
  readonly onConfirm?: (() => void) | undefined;
  readonly onCancel?: (() => void) | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
}

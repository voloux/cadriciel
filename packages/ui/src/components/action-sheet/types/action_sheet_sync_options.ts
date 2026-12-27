import type { OpenChangeReason } from "@voloux/ui/core";

export interface ActionSheetSyncOptions {
  readonly open: boolean;
  readonly closeOnBackdropPress: boolean;
  readonly onCancel?: (() => void) | undefined;
  readonly onOpenChange: (open: boolean, reason: OpenChangeReason) => void;
}

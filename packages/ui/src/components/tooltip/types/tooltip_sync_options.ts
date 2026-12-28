import type { OpenChangeDetails, TooltipGroupController } from "@voloux/ui/core";

export interface TooltipSyncOptions {
  readonly tooltipId: string;
  readonly controlledOpen?: boolean | undefined;
  readonly disabled: boolean;
  readonly delayMs?: number | undefined;
  readonly closeOnPress?: boolean | undefined;
  readonly groupController?: TooltipGroupController | null | undefined;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
}

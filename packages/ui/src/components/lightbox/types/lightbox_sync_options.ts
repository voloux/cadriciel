import type { OpenChangeDetails } from "@voloux/ui/core";

export interface LightboxSyncOptions {
  readonly open: boolean;
  readonly itemCount: number;
  readonly initialIndex: number;
  readonly controlledIndex?: number | undefined;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly zoomStep: number;
  readonly closeOnBackdrop: boolean;
  readonly isRtl: boolean;
  readonly doubleTapWindowMs: number;
  readonly onOpenChange?: ((open: boolean, details?: OpenChangeDetails) => void) | undefined;
  readonly onIndexChange?: ((index: number) => void) | undefined;
}

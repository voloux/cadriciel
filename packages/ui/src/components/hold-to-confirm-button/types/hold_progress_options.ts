import type { HapticsController } from "@voloux/ui/motion";

export interface HoldProgressOptions {
  readonly durationMs: number;
  readonly disabled: boolean;
  readonly haptics: HapticsController;
  readonly onConfirm: () => void;
  readonly onCancel?: (() => void) | undefined;
  readonly onProgressChange?: ((progress: number) => void) | undefined;
}

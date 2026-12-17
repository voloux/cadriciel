import type { HapticEvent } from "@voloux/ui/motion";

export interface TabsDragOptions {
  readonly canReorder: boolean;
  readonly isVertical: boolean;
  readonly activationDistancePx: number;
  readonly tabNodes: readonly unknown[];
  readonly onReorder?: ((nextOrder: readonly string[]) => void) | undefined;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}

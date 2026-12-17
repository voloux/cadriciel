import type { HapticEvent } from "@voloux/ui/motion";

export interface TabsKeyboardContext {
  readonly canReorder: boolean;
  readonly orientation: "horizontal" | "vertical";
  readonly isRtl: boolean;
  readonly tabNodes: readonly unknown[];
  readonly onChange?: ((value: string) => void) | undefined;
  readonly onReorder?: ((nextOrder: readonly string[]) => void) | undefined;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}

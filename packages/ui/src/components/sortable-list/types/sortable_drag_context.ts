import type { HapticEvent } from "@voloux/ui/motion";

import type { SortableItem } from "./sortable_item.js";

export interface SortableDragContext {
  readonly dndEnabled: boolean;
  readonly activationDistancePx: number;
  readonly touchLongPressToDrag: boolean;
  readonly autoScrollEdgePx: number;
  readonly longPressDelayMs: number;
  readonly isHorizontal: boolean;
  readonly isRtl: boolean;
  readonly reducedMotion: boolean;
  readonly listNode: unknown;
  readonly itemNodes: ReadonlyMap<string, unknown>;
  readonly onReorder: (items: readonly SortableItem[], fromIndex: number, toIndex: number) => void;
  readonly onTactile?: ((event: HapticEvent) => void) | undefined;
}

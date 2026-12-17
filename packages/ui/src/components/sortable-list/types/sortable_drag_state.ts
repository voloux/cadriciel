import type { SortableItem } from "./sortable_item.js";
import type { SortablePointerEvent } from "./sortable_pointer_event.js";

export interface SortableDragState {
  readonly item: SortableItem;
  readonly fromIndex: number;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  readonly target: SortablePointerEvent["currentTarget"];
  readonly isTouchPending: boolean;
  touchReady: boolean;
  active: boolean;
}

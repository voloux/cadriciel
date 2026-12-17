import type { ModalDragOffset } from "./modal_drag_offset.js";

export interface ModalDragCallbacks {
  readonly onDraggingChange: (dragging: boolean) => void;
  readonly onOffsetChange: (offset: ModalDragOffset) => void;
  readonly onDragStartTactile: () => void;
  readonly onSnapTactile: () => void;
}

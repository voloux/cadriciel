import { BaseModel } from "@voloux/ui/core";

import type { SwipeableRowState } from "../types/swipeable_row_state.js";

export class SwipeableRowModel extends BaseModel<SwipeableRowState> {
  constructor() {
    super({ offsetX: 0, hovered: false, dragging: false });
  }

  setOffsetX(offsetX: number): void {
    this.updateState((prev) => (prev.offsetX === offsetX ? prev : { ...prev, offsetX }));
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
  }

  setDragging(dragging: boolean): void {
    this.updateState((prev) => (prev.dragging === dragging ? prev : { ...prev, dragging }));
  }

  resetSwipe(): void {
    this.updateState((prev) =>
      prev.offsetX === 0 && !prev.dragging ? prev : { ...prev, offsetX: 0, dragging: false },
    );
  }
}

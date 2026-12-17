import { BaseModel } from "@voloux/ui/core";

import type { BoundingRect } from "@voloux/ui/core";

import type { MeasuredViewState } from "../types/measured_view_state.js";

export class MeasuredViewModel extends BaseModel<MeasuredViewState> {
  constructor() {
    super({ rect: null });
  }

  static resolveNativeRect(
    layout: BoundingRect,
    windowX: number,
    windowY: number,
    width: number,
    height: number,
  ): BoundingRect {
    const isAttached = Number.isFinite(windowX) && Number.isFinite(windowY);
    return {
      x: isAttached ? windowX : layout.x,
      y: isAttached ? windowY : layout.y,
      width: Number.isFinite(width) ? width : layout.width,
      height: Number.isFinite(height) ? height : layout.height,
    };
  }

  setRect(rect: BoundingRect): boolean {
    let changed = false;
    this.syncStateSilent((prev) => {
      if (
        prev.rect !== null &&
        prev.rect.x === rect.x &&
        prev.rect.y === rect.y &&
        prev.rect.width === rect.width &&
        prev.rect.height === rect.height
      ) {
        return prev;
      }
      changed = true;
      return { rect };
    });
    return changed;
  }
}

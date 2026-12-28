import { BaseModel } from "@voloux/ui/core";

import type { BottomSheetState } from "../types/bottom_sheet_state.js";

export class BottomSheetModel extends BaseModel<BottomSheetState> {
  constructor(initialOpen = false, initialDetentIndex = 0) {
    super({
      open: initialOpen,
      detentIndex: Math.max(0, initialDetentIndex),
      dragOffsetY: 0,
      isDragging: false,
    });
  }

  static clampDetentIndex(index: number, detentCount: number): number {
    if (detentCount <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(detentCount - 1, index));
  }

  syncOpenAndDetents(open: boolean, detentCount: number): void {
    this.syncStateSilent((prev) => {
      const clampedDetent = BottomSheetModel.clampDetentIndex(prev.detentIndex, detentCount);
      if (prev.open === open && prev.detentIndex === clampedDetent) {
        return prev;
      }
      const next = { ...prev, open, detentIndex: clampedDetent };
      return open ? next : { ...next, dragOffsetY: 0, isDragging: false };
    });
  }

  setDetentIndex(index: number, detentCount: number): number {
    const clamped = BottomSheetModel.clampDetentIndex(index, detentCount);
    this.updateState((prev) =>
      prev.detentIndex === clamped ? prev : { ...prev, detentIndex: clamped },
    );
    return clamped;
  }

  setDragOffsetY(offsetY: number): void {
    this.updateState((prev) =>
      prev.dragOffsetY === offsetY ? prev : { ...prev, dragOffsetY: offsetY },
    );
  }

  setDragging(isDragging: boolean): void {
    this.updateState((prev) => (prev.isDragging === isDragging ? prev : { ...prev, isDragging }));
  }

  resetDrag(): void {
    this.updateState((prev) =>
      prev.dragOffsetY === 0 && !prev.isDragging
        ? prev
        : { ...prev, dragOffsetY: 0, isDragging: false },
    );
  }

  closeSheet(): void {
    this.updateState((prev) => ({ ...prev, open: false, dragOffsetY: 0, isDragging: false }));
  }
}

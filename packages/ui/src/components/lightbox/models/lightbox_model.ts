import { BaseModel } from "@voloux/ui/core";

import { clampLightboxZoom } from "../utils/clamp_lightbox_zoom.js";

import type { LightboxSlideDirection } from "../types/lightbox_slide_direction.js";
import type { LightboxState } from "../types/lightbox_state.js";

export class LightboxModel extends BaseModel<LightboxState> {
  constructor(initialOpen = false, initialIndex = 0) {
    const safeIndex = Math.max(0, initialIndex);
    super({
      open: initialOpen,
      activeIndex: safeIndex,
      prevIndex: safeIndex,
      slideDirection: "initial",
      zoom: 1,
      panX: 0,
      panY: 0,
    });
  }

  static clampIndex(index: number, itemCount: number): number {
    if (itemCount <= 0) {
      return 0;
    }
    return Math.max(0, Math.min(itemCount - 1, index));
  }

  static wrapIndex(index: number, itemCount: number): number {
    if (itemCount <= 0) {
      return 0;
    }
    return ((index % itemCount) + itemCount) % itemCount;
  }

  static resolveSlideDirection(
    prevIndex: number,
    nextIndex: number,
    itemCount: number,
  ): LightboxSlideDirection {
    if (prevIndex === nextIndex) {
      return "initial";
    }
    const isWrapForward = prevIndex === itemCount - 1 && nextIndex === 0 && itemCount > 2;
    const isWrapBackward = prevIndex === 0 && nextIndex === itemCount - 1 && itemCount > 2;
    if (isWrapForward || (!isWrapBackward && nextIndex > prevIndex)) {
      return "next";
    }
    return "prev";
  }

  syncExternal(options: {
    readonly open: boolean;
    readonly itemCount: number;
    readonly initialIndex: number;
    readonly controlledIndex?: number | undefined;
  }): void {
    this.syncStateSilent((prev) => {
      const clampedInitial = LightboxModel.clampIndex(options.initialIndex, options.itemCount);
      const isControlled = options.controlledIndex !== undefined;
      if (prev.open !== options.open) {
        if (options.open) {
          const resolvedIndex = isControlled
            ? LightboxModel.clampIndex(options.controlledIndex, options.itemCount)
            : clampedInitial;
          return {
            open: true,
            activeIndex: resolvedIndex,
            prevIndex: resolvedIndex,
            slideDirection: "initial",
            zoom: 1,
            panX: 0,
            panY: 0,
          };
        }
        return { ...prev, open: false };
      }

      const rawIndex = isControlled ? options.controlledIndex : prev.activeIndex;
      const nextIndex = LightboxModel.clampIndex(rawIndex, options.itemCount);
      if (nextIndex !== prev.activeIndex || prev.prevIndex !== nextIndex) {
        const direction =
          prev.prevIndex !== nextIndex
            ? LightboxModel.resolveSlideDirection(prev.prevIndex, nextIndex, options.itemCount)
            : prev.slideDirection;
        return { ...prev, activeIndex: nextIndex, prevIndex: nextIndex, slideDirection: direction };
      }
      return prev;
    });
  }

  setActiveIndex(nextIndex: number, itemCount: number, isControlled: boolean): number {
    const wrapped = LightboxModel.wrapIndex(nextIndex, itemCount);
    this.updateState((prev) => {
      const direction =
        prev.prevIndex !== wrapped
          ? LightboxModel.resolveSlideDirection(prev.prevIndex, wrapped, itemCount)
          : prev.slideDirection;
      return {
        ...prev,
        activeIndex: isControlled ? prev.activeIndex : wrapped,
        prevIndex: isControlled ? prev.prevIndex : wrapped,
        slideDirection: isControlled ? prev.slideDirection : direction,
        zoom: 1,
        panX: 0,
        panY: 0,
      };
    });
    return wrapped;
  }

  setZoom(nextZoom: number, minZoom: number, maxZoom: number): number {
    const clamped = clampLightboxZoom(nextZoom, minZoom, maxZoom);
    this.updateState((prev) => ({
      ...prev,
      zoom: clamped,
      panX: clamped <= minZoom ? 0 : prev.panX,
      panY: clamped <= minZoom ? 0 : prev.panY,
    }));
    return clamped;
  }

  setPan(x: number, y: number): void {
    this.updateState((prev) => {
      if (prev.zoom <= 1.01) {
        return prev;
      }
      if (prev.panX === x && prev.panY === y) {
        return prev;
      }
      return { ...prev, panX: x, panY: y };
    });
  }

  resetTransform(minZoom = 1): void {
    this.updateState((prev) => ({ ...prev, zoom: minZoom, panX: 0, panY: 0 }));
  }
}

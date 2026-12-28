import { BaseModel } from "@voloux/ui/core";

import { clampLightboxZoom } from "../utils/clamp_lightbox_zoom.js";

import type { BoundingRect } from "@voloux/ui/core";

import type { LightboxPoint } from "../types/lightbox_point.js";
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
      viewport: null,
      picture: null,
    });
  }

  /**
   * How far the picture can be moved from the middle at a zoom: until its edge is at the edge of
   * the area around it. `null` means that the sizes are not known.
   */
  static resolvePanRoom(
    { viewport, picture }: Pick<LightboxState, "picture" | "viewport">,
    zoom: number,
  ): LightboxPoint | null {
    if (viewport === null || picture === null || viewport.width <= 0 || viewport.height <= 0) {
      return null;
    }
    return {
      x: Math.max(0, (picture.width * zoom - viewport.width) / 2),
      y: Math.max(0, (picture.height * zoom - viewport.height) / 2),
    };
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
            viewport: prev.viewport,
            picture: prev.picture,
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

  setViewport(viewport: BoundingRect): void {
    this.updateState((prev) => ({ ...prev, viewport }));
    this.#keepInReach();
  }

  setPicture(picture: BoundingRect): void {
    this.updateState((prev) => ({ ...prev, picture }));
    this.#keepInReach();
  }

  /** The nearest place at which the picture covers the area, or is in the middle of it. */
  limitPan(pan: LightboxPoint, zoom: number): LightboxPoint {
    const room = LightboxModel.resolvePanRoom(this.getState(), zoom);
    // Without room the place is 0, and not the -0 that a plain minus makes of it.
    return room === null
      ? pan
      : {
          x: Math.max(0 - room.x, Math.min(room.x, pan.x)),
          y: Math.max(0 - room.y, Math.min(room.y, pan.y)),
        };
  }

  /** A place in the window, measured from the middle of the area. */
  resolveAnchor(clientX: number, clientY: number): LightboxPoint | undefined {
    const { viewport } = this.getState();
    return viewport === null || viewport.width <= 0 || viewport.height <= 0
      ? undefined
      : {
          x: clientX - viewport.x - viewport.width / 2,
          y: clientY - viewport.y - viewport.height / 2,
        };
  }

  /** Zooms around `anchor`, a place measured from the middle of the area. */
  setZoom(
    nextZoom: number,
    minZoom: number,
    maxZoom: number,
    anchor: LightboxPoint = { x: 0, y: 0 },
  ): number {
    const clamped = clampLightboxZoom(nextZoom, minZoom, maxZoom);
    this.updateState((prev) => {
      const ratio = prev.zoom > 0 ? clamped / prev.zoom : 1;
      const pan =
        clamped <= minZoom
          ? { x: 0, y: 0 }
          : this.limitPan(
              {
                x: anchor.x - (anchor.x - prev.panX) * ratio,
                y: anchor.y - (anchor.y - prev.panY) * ratio,
              },
              clamped,
            );
      return { ...prev, zoom: clamped, panX: pan.x, panY: pan.y };
    });
    return clamped;
  }

  setPan(x: number, y: number): void {
    this.updateState((prev) => {
      if (prev.zoom <= 1.01) {
        return prev;
      }
      const pan = this.limitPan({ x, y }, prev.zoom);
      if (prev.panX === pan.x && prev.panY === pan.y) {
        return prev;
      }
      return { ...prev, panX: pan.x, panY: pan.y };
    });
  }

  #keepInReach(): void {
    const { panX, panY } = this.getState();
    this.setPan(panX, panY);
  }

  resetTransform(minZoom = 1): void {
    this.updateState((prev) => ({ ...prev, zoom: minZoom, panX: 0, panY: 0 }));
  }
}

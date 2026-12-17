import { BaseModel } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { BoxPointerEvent } from "../types/box_pointer_event.js";
import type { BoxState } from "../types/box_state.js";

export class BoxModel extends BaseModel<BoxState> {
  static readonly MAX_UNITLESS_LINE_HEIGHT = 4;

  constructor(initial?: Partial<BoxState>) {
    super({ tag: initial?.tag ?? "div", desktopDragRegion: initial?.desktopDragRegion });
  }

  static resolveWebStyle(rawStyle: PrimitiveStyle | undefined): PrimitiveStyle | undefined {
    if (
      rawStyle !== undefined &&
      typeof rawStyle.lineHeight === "number" &&
      rawStyle.lineHeight > BoxModel.MAX_UNITLESS_LINE_HEIGHT
    ) {
      return { ...rawStyle, lineHeight: `${String(rawStyle.lineHeight)}px` };
    }
    return rawStyle;
  }

  static mergeDesktopDragRegion(
    style: PrimitiveStyle | undefined,
    desktopDragRegion: "drag" | "no-drag" | undefined,
  ): PrimitiveStyle | undefined {
    if (desktopDragRegion === undefined) {
      return style;
    }
    return style !== undefined
      ? { ...style, WebkitAppRegion: desktopDragRegion }
      : { WebkitAppRegion: desktopDragRegion };
  }

  static resolveLiveRegion(
    ariaLive: "off" | "polite" | "assertive" | undefined,
  ): "none" | "polite" | "assertive" | undefined {
    if (ariaLive === "polite") {
      return "polite";
    }
    if (ariaLive === "assertive") {
      return "assertive";
    }
    if (ariaLive === "off") {
      return "none";
    }
    return undefined;
  }

  static createNativePointerEvent(pageX: number, pageY: number): BoxPointerEvent {
    return {
      clientX: pageX,
      clientY: pageY,
      button: 0,
      preventDefault: BoxModel.#noop,
      stopPropagation: BoxModel.#noop,
    };
  }

  static #noop(): void {
    // No-op for synthetic pointer event preventDefault/stopPropagation on React Native.
  }

  sync(tag: BoxState["tag"] | undefined, desktopDragRegion: "drag" | "no-drag" | undefined): void {
    const resolvedTag = tag ?? "div";
    this.syncStateSilent((prev) =>
      prev.tag === resolvedTag && prev.desktopDragRegion === desktopDragRegion
        ? prev
        : { tag: resolvedTag, desktopDragRegion },
    );
  }
}

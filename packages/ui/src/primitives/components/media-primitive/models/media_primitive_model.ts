import { BaseModel } from "@voloux/ui/core";

import type { NativeViewport } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { MediaPrimitiveState } from "../types/media_primitive_state.js";

export class MediaPrimitiveModel extends BaseModel<MediaPrimitiveState> {
  constructor(src = "") {
    super({ src, loaded: false });
  }

  static resolveWebStyle(
    width: number | string | undefined,
    height: number | string | undefined,
    objectFit: "cover" | "contain" | "fill" | "none" | "scale-down" | undefined,
    style: PrimitiveStyle | undefined,
  ): PrimitiveStyle {
    const base: Record<string, unknown> = {};
    if (width !== undefined) {
      base.width = width;
    }
    if (height !== undefined) {
      base.height = height;
    }
    if (objectFit !== undefined) {
      base.objectFit = objectFit;
    }
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  static resolveNativeResizeMode(
    objectFit: "cover" | "contain" | "fill" | "none" | "scale-down" | undefined,
  ): "cover" | "contain" | "stretch" | "center" {
    if (objectFit === "contain" || objectFit === "scale-down") {
      return "contain";
    }
    if (objectFit === "fill") {
      return "stretch";
    }
    if (objectFit === "none") {
      return "center";
    }
    return "cover";
  }

  /**
   * Whether the style leaves a side of the image open. The web then takes it from the file; React
   * Native shows nothing.
   */
  static needsNaturalSize(style: Readonly<Record<string, unknown>>): boolean {
    const isSizedByParent =
      style.position === "absolute" || style.flex !== undefined || style.flexGrow !== undefined;
    return (
      !isSizedByParent &&
      style.aspectRatio === undefined &&
      (style.width === undefined || style.height === undefined)
    );
  }

  /** The open sides from the size of the file, which only shrinks to stay within the limits. */
  static resolveNaturalSizeStyle(
    natural: NativeViewport,
    style: Readonly<Record<string, unknown>>,
  ): Readonly<Record<string, number>> {
    if (natural.width <= 0 || natural.height <= 0) {
      return {};
    }
    const aspectRatio = natural.width / natural.height;
    if (style.width !== undefined || style.height !== undefined) {
      return { aspectRatio };
    }
    const { maxWidth, maxHeight } = style;
    const width = Math.min(
      natural.width,
      typeof maxWidth === "number" ? maxWidth : natural.width,
      typeof maxHeight === "number" ? maxHeight * aspectRatio : natural.width,
    );
    return { width, aspectRatio };
  }

  static hasSource(src: string): boolean {
    return src.trim().length > 0;
  }
}

import { BaseModel } from "@voloux/ui/core";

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

  static hasSource(src: string): boolean {
    return src.trim().length > 0;
  }
}

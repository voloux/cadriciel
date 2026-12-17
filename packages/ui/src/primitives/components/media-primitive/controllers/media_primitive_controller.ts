import { BaseController } from "@voloux/ui/core";

import { MediaPrimitiveModel } from "../models/media_primitive_model.js";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { MediaPrimitiveProps } from "../types/media_primitive_props.js";
import type { MediaPrimitiveState } from "../types/media_primitive_state.js";

export class MediaPrimitiveController extends BaseController<
  MediaPrimitiveState,
  MediaPrimitiveModel
> {
  constructor(src = "") {
    super(new MediaPrimitiveModel(src));
  }

  static resolveWebStyle(
    width: number | string | undefined,
    height: number | string | undefined,
    objectFit: MediaPrimitiveProps["objectFit"],
    style: PrimitiveStyle | undefined,
  ): PrimitiveStyle {
    return MediaPrimitiveModel.resolveWebStyle(width, height, objectFit, style);
  }

  static resolveNativeResizeMode(
    objectFit: MediaPrimitiveProps["objectFit"],
  ): "cover" | "contain" | "stretch" | "center" {
    return MediaPrimitiveModel.resolveNativeResizeMode(objectFit);
  }

  static hasSource(src: string): boolean {
    return MediaPrimitiveModel.hasSource(src);
  }
}

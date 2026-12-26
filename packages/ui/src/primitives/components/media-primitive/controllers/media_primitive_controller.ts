import { BaseController } from "@voloux/ui/core";

import { MediaPrimitiveModel } from "../models/media_primitive_model.js";

import type { NativeViewport } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { MediaNaturalSize } from "../types/media_natural_size.js";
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

  static needsNaturalSize(style: Readonly<Record<string, unknown>>): boolean {
    return MediaPrimitiveModel.needsNaturalSize(style);
  }

  static resolveNaturalSizeStyle(
    natural: NativeViewport,
    style: Readonly<Record<string, unknown>>,
  ): Readonly<Record<string, number>> {
    return MediaPrimitiveModel.resolveNaturalSizeStyle(natural, style);
  }

  /** The size of a loaded file. Drawings without a size of their own report 0 in some browsers. */
  static readNaturalSize(source: MediaNaturalSize | undefined): MediaNaturalSize | null {
    return source !== undefined && source.width > 0 && source.height > 0
      ? { width: source.width, height: source.height }
      : null;
  }

  /** Reports at once whether a picture has loaded, if the browser is already done with it. */
  static async reportEarlyResult(
    image: Pick<HTMLImageElement, "complete" | "decode" | "getAttribute" | "naturalWidth">,
    report: (isLoaded: boolean) => void,
  ): Promise<void> {
    if (!image.complete || (image.getAttribute("src") ?? "") === "") {
      return;
    }
    if (image.naturalWidth > 0) {
      report(true);
      return;
    }
    // Drawings without a size of their own have a width of 0 too, but can be drawn.
    try {
      await image.decode();
      report(true);
    } catch {
      report(false);
    }
  }

  static hasSource(src: string): boolean {
    return MediaPrimitiveModel.hasSource(src);
  }
}

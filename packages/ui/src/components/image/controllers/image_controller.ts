import { PresentationController } from "@voloux/ui/core";

import { ImageModel } from "../models/image_model.js";

import type { ImageOptions } from "../types/image_options.js";
import type { ImageState } from "../types/image_state.js";

export class ImageController extends PresentationController<ImageState, ImageModel> {
  constructor(modelOrOptions?: ImageModel | ImageOptions) {
    super(modelOrOptions instanceof ImageModel ? modelOrOptions : new ImageModel(modelOrOptions));
  }

  syncOptions(options: ImageOptions): void {
    this.model.syncOptions(options);
  }

  handleLoad(onLoad?: () => void): void {
    this.model.markLoaded(this.getState().src);
    onLoad?.();
  }

  handleError(onError?: () => void): void {
    this.model.markError(this.getState().src);
    onError?.();
  }

  setHovered(hovered: boolean): void {
    this.model.setHovered(hovered);
  }

  setPressed(pressed: boolean): void {
    this.model.setPressed(pressed);
  }

  setFocused(focused: boolean): void {
    this.model.setFocused(focused);
  }
}

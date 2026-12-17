import { PresentationController } from "@voloux/ui/core";

import { AvatarModel } from "../models/avatar_model.js";

import type { AvatarOptions } from "../types/avatar_options.js";
import type { AvatarState } from "../types/avatar_state.js";

export class AvatarController extends PresentationController<AvatarState, AvatarModel> {
  constructor(modelOrOptions?: AvatarModel | AvatarOptions) {
    super(modelOrOptions instanceof AvatarModel ? modelOrOptions : new AvatarModel(modelOrOptions));
  }

  syncOptions(options: AvatarOptions): void {
    this.model.syncOptions(options);
  }

  handleImageError(): void {
    this.model.markImageError(this.getState().src);
  }

  handleImageLoad(): void {
    this.model.markImageLoad(this.getState().src);
  }

  setHovered(hovered: boolean): void {
    this.model.setHovered(hovered);
  }
}

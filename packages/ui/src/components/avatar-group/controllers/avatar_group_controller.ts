import { PresentationController } from "@voloux/ui/core";

import { AvatarGroupModel } from "../models/avatar_group_model.js";

import type { AvatarGroupOptions } from "../types/avatar_group_options.js";
import type { AvatarGroupState } from "../types/avatar_group_state.js";

export class AvatarGroupController extends PresentationController<
  AvatarGroupState,
  AvatarGroupModel
> {
  constructor(modelOrOptions?: AvatarGroupModel | AvatarGroupOptions) {
    super(
      modelOrOptions instanceof AvatarGroupModel
        ? modelOrOptions
        : new AvatarGroupModel(modelOrOptions),
    );
  }

  syncOptions(options: AvatarGroupOptions): void {
    this.model.syncOptions(options);
  }

  closePopover(): void {
    this.model.setPopoverOpen(false);
  }

  togglePopover(): void {
    this.model.togglePopover();
  }

  setHoveredIndex(index: number | null): void {
    this.model.setHoveredIndex(index);
  }

  clearHoveredIndexIf(index: number): void {
    this.model.clearHoveredIndexIf(index);
  }
}

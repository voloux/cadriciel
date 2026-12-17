import { PresentationController } from "@voloux/ui/core";

import { HeadingModel } from "../models/heading_model.js";

import type { HeadingOptions } from "../types/heading_options.js";
import type { HeadingState } from "../types/heading_state.js";

export class HeadingController extends PresentationController<HeadingState, HeadingModel> {
  constructor(modelOrOptions?: HeadingModel | HeadingOptions) {
    super(
      modelOrOptions instanceof HeadingModel ? modelOrOptions : new HeadingModel(modelOrOptions),
    );
  }

  syncOptions(options: HeadingOptions): void {
    this.model.syncOptions(options);
  }

  setHeadingHovered(hovered: boolean): void {
    this.model.setHeadingHovered(hovered);
  }

  setAnchorFocused(focused: boolean): void {
    this.model.setAnchorFocused(focused);
  }

  copyAnchor(copy: (value: string) => Promise<boolean>, onCopied: () => void): void {
    const { targetHref } = this.getState();
    if (targetHref === undefined || targetHref.length === 0) {
      return;
    }
    const runCopy = async (): Promise<void> => {
      const didCopy = await copy(targetHref);
      if (didCopy) {
        onCopied();
      }
    };
    void runCopy();
  }
}

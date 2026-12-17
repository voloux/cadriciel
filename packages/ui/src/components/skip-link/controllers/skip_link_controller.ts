import { InteractionController } from "@voloux/ui/core";

import { SkipLinkModel } from "../models/skip_link_model.js";

import type { InteractionOptions } from "@voloux/ui/core";

export class SkipLinkController extends InteractionController {
  constructor(modelOrOptions?: SkipLinkModel | InteractionOptions) {
    super(
      modelOrOptions instanceof SkipLinkModel ? modelOrOptions : new SkipLinkModel(modelOrOptions),
    );
  }

  handleFocus(): void {
    this.send({ type: "FOCUS", visible: true });
  }

  handleBlur(): void {
    this.send({ type: "BLUR" });
  }
}

import { PresentationModel } from "@voloux/ui/core";

import type { IconOptions } from "../types/icon_options.js";
import type { IconState } from "../types/icon_state.js";

export class IconModel extends PresentationModel<IconState> {
  constructor(options?: IconOptions) {
    super(IconModel.resolveState(options ?? { name: "star-fill" }));
  }

  static resolveState(options: IconOptions): IconState {
    const isDecorative = options.ariaLabel === undefined || options.ariaLabel.length === 0;
    return { ready: true, name: options.name, isDecorative };
  }

  syncOptions(options: IconOptions): void {
    const next = IconModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.name === next.name &&
        prev.isDecorative === next.isDecorative
      ) {
        return prev;
      }
      return next;
    });
  }
}

import { PresentationModel } from "@voloux/ui/core";

import type { EmptyStateOptions } from "../types/empty_state_options.js";
import type { EmptyStateState } from "../types/empty_state_state.js";

export class EmptyStateModel extends PresentationModel<EmptyStateState> {
  constructor(options?: EmptyStateOptions) {
    super(EmptyStateModel.resolveState(options ?? { compact: false, hasActions: false }));
  }

  static resolveState(options: EmptyStateOptions): EmptyStateState {
    return {
      ready: true,
      compact: options.compact,
      iconContainerSize: options.compact ? 36 : 48,
      iconSize: options.compact ? 18 : 22,
      hasActions: options.hasActions,
    };
  }

  syncOptions(options: EmptyStateOptions): void {
    const next = EmptyStateModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (prev.compact === next.compact && prev.hasActions === next.hasActions) {
        return prev;
      }
      return next;
    });
  }
}

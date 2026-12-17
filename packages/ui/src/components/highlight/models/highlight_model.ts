import { PresentationModel } from "@voloux/ui/core";

import type { HighlightOptions } from "../types/highlight_options.js";
import type { HighlightState } from "../types/highlight_state.js";

export class HighlightModel extends PresentationModel<HighlightState> {
  constructor(options?: HighlightOptions) {
    super(
      HighlightModel.resolveState(
        options ?? { systemReducedMotion: false, configReducedMotion: "system" },
      ),
    );
  }

  static resolveState(options: HighlightOptions): HighlightState {
    return {
      ready: true,
      tone: options.tone ?? "warning",
      caseSensitive: options.caseSensitive === true,
      reducedMotion: options.configReducedMotion === "instant" || options.systemReducedMotion,
    };
  }

  syncOptions(options: HighlightOptions): void {
    const next = HighlightModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.tone === next.tone &&
        prev.caseSensitive === next.caseSensitive &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }
}

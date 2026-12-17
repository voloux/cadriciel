import { PresentationController } from "@voloux/ui/core";

import { HighlightModel } from "../models/highlight_model.js";
import { segmentHighlightText } from "../utils/segment_highlight_text.js";

import type { HighlightOptions } from "../types/highlight_options.js";
import type { HighlightSegment } from "../types/highlight_segment.js";
import type { HighlightState } from "../types/highlight_state.js";

export class HighlightController extends PresentationController<HighlightState, HighlightModel> {
  constructor(modelOrOptions?: HighlightModel | HighlightOptions) {
    super(
      modelOrOptions instanceof HighlightModel
        ? modelOrOptions
        : new HighlightModel(modelOrOptions),
    );
  }

  static segmentText(
    text: string,
    queries: readonly string[],
    caseSensitive: boolean,
  ): readonly HighlightSegment[] {
    return segmentHighlightText(text, queries, caseSensitive);
  }

  syncOptions(options: HighlightOptions): void {
    this.model.syncOptions(options);
  }
}

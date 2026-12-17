import { PresentationController } from "@voloux/ui/core";

import { ProgressBarModel } from "../models/progress_bar_model.js";

import type { ProgressBarOptions } from "../types/progress_bar_options.js";
import type { ProgressBarSegment } from "../types/progress_bar_segment.js";
import type { ProgressBarState } from "../types/progress_bar_state.js";

export class ProgressBarController extends PresentationController<
  ProgressBarState,
  ProgressBarModel
> {
  constructor(modelOrOptions?: ProgressBarModel | ProgressBarOptions) {
    super(
      modelOrOptions instanceof ProgressBarModel
        ? modelOrOptions
        : new ProgressBarModel(modelOrOptions),
    );
  }

  static buildSegmentDescriptors(
    segmentCount: number,
    clampedValue: number,
  ): readonly ProgressBarSegment[] {
    const items: ProgressBarSegment[] = [];
    if (segmentCount <= 1) {
      return items;
    }
    const step = 100 / segmentCount;
    for (let index = 0; index < segmentCount; index += 1) {
      const start = index * step;
      const localFill = Math.min(100, Math.max(0, ((clampedValue - start) / step) * 100));
      items.push({ key: `segment-${String(index + 1)}`, fillPercent: localFill });
    }
    return items;
  }

  syncOptions(options: ProgressBarOptions): void {
    this.model.syncOptions(options);
  }
}

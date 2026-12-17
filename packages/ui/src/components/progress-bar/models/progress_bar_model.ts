import { PresentationModel } from "@voloux/ui/core";

import { clampProgressValue } from "../utils/clamp_progress_value.js";

import type { ProgressBarOptions } from "../types/progress_bar_options.js";
import type { ProgressBarState } from "../types/progress_bar_state.js";

export class ProgressBarModel extends PresentationModel<ProgressBarState> {
  constructor(options?: ProgressBarOptions) {
    super(ProgressBarModel.resolveState(options ?? { size: "md", indeterminate: false }));
  }

  static resolveTrackHeight(size: "sm" | "md" | "lg"): number {
    if (size === "sm") {
      return 4;
    }
    if (size === "lg") {
      return 12;
    }
    return 8;
  }

  static resolveState(options: ProgressBarOptions): ProgressBarState {
    const clampedValue = clampProgressValue(options.value);
    const clampedBuffer =
      options.bufferValue !== undefined ? clampProgressValue(options.bufferValue) : undefined;
    const segmentCount =
      options.segments !== undefined && options.segments > 1 ? Math.floor(options.segments) : 1;
    const trackHeight = ProgressBarModel.resolveTrackHeight(options.size);
    return {
      ready: true,
      clampedValue,
      clampedBuffer,
      segmentCount,
      trackHeight,
      indeterminate: options.indeterminate,
    };
  }

  syncOptions(options: ProgressBarOptions): void {
    const next = ProgressBarModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.clampedValue === next.clampedValue &&
        prev.clampedBuffer === next.clampedBuffer &&
        prev.segmentCount === next.segmentCount &&
        prev.trackHeight === next.trackHeight &&
        prev.indeterminate === next.indeterminate
      ) {
        return prev;
      }
      return next;
    });
  }
}

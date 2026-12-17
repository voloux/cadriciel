import { PresentationModel } from "@voloux/ui/core";

import type { AspectRatioOptions } from "../types/aspect_ratio_options.js";
import type { AspectRatioState } from "../types/aspect_ratio_state.js";

export class AspectRatioModel extends PresentationModel<AspectRatioState> {
  static readonly DEFAULT_RATIO = 16 / 9;

  constructor(options?: AspectRatioOptions) {
    super(
      options !== undefined
        ? AspectRatioModel.resolveState(options)
        : {
            ready: true,
            safeRatio: AspectRatioModel.DEFAULT_RATIO,
            resolvedRadius: 0,
            reducedMotion: false,
          },
    );
  }

  static resolveState(options: AspectRatioOptions): AspectRatioState {
    const safeRatio =
      options.ratio !== undefined && options.ratio > 0
        ? options.ratio
        : AspectRatioModel.DEFAULT_RATIO;

    let resolvedRadius = options.radii.none;
    if (typeof options.radius === "number") {
      resolvedRadius = options.radius;
    } else if (options.radius !== undefined) {
      resolvedRadius = options.radii[options.radius];
    } else if (options.concentricRadius !== null) {
      resolvedRadius = options.concentricRadius;
    }

    const reducedMotion =
      options.systemReducedMotion ||
      options.configReducedMotion === "instant" ||
      options.durationScale <= 0;

    return { ready: true, safeRatio, resolvedRadius, reducedMotion };
  }

  syncOptions(options: AspectRatioOptions): void {
    const next = AspectRatioModel.resolveState(options);
    this.syncStateSilent((prev) => {
      if (
        prev.ready === next.ready &&
        prev.safeRatio === next.safeRatio &&
        prev.resolvedRadius === next.resolvedRadius &&
        prev.reducedMotion === next.reducedMotion
      ) {
        return prev;
      }
      return next;
    });
  }
}

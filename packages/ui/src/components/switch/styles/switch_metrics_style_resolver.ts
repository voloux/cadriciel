import { BaseStyleResolver } from "@voloux/ui/core";

import type { SwitchMetrics } from "../types/switch_metrics.js";
import type { SwitchMetricsInput } from "../types/switch_metrics_input.js";
import type { SwitchSize } from "../types/switch_size.js";

export class SwitchMetricsStyleResolver extends BaseStyleResolver<
  SwitchMetricsInput,
  SwitchMetrics
> {
  static readonly #DIMENSIONS_BY_SIZE: Readonly<
    Record<
      SwitchSize,
      {
        readonly trackWidth: number;
        readonly trackHeight: number;
        readonly trackPadding: number;
        readonly iconSize: number;
      }
    >
  > = {
    sm: { trackWidth: 34, trackHeight: 20, trackPadding: 2, iconSize: 10 },
    md: { trackWidth: 44, trackHeight: 24, trackPadding: 2, iconSize: 12 },
    lg: { trackWidth: 54, trackHeight: 30, trackPadding: 3, iconSize: 14 },
  };

  static resolve(input: SwitchMetricsInput): SwitchMetrics {
    const { tokens, size, borderInset = 0 } = input;
    const dims = SwitchMetricsStyleResolver.#DIMENSIONS_BY_SIZE[size];
    const inset = Math.max(0, borderInset);
    const thumbSize = Math.max(8, dims.trackHeight - dims.trackPadding * 2 - inset * 2);
    const translateDistance = Math.max(
      0,
      dims.trackWidth - thumbSize - dims.trackPadding * 2 - inset * 2,
    );
    const typo = tokens.typography[size];

    return {
      trackWidth: dims.trackWidth,
      trackHeight: dims.trackHeight,
      thumbSize,
      trackPadding: dims.trackPadding,
      translateDistance,
      fontSize: typo.fontSize,
      lineHeight: typo.lineHeight,
      iconSize: dims.iconSize,
    };
  }

  resolve(input: SwitchMetricsInput): SwitchMetrics {
    return SwitchMetricsStyleResolver.resolve(input);
  }
}

import type { CompiledTokenSet } from "@voloux/tokens";

import type { SwitchMetrics } from "../types/switch-metrics.js";
import type { SwitchSize } from "../types/switch-size.js";

const DIMENSIONS_BY_SIZE: Readonly<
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

export function resolveSwitchMetrics(tokens: CompiledTokenSet, size: SwitchSize): SwitchMetrics {
  const dims = DIMENSIONS_BY_SIZE[size];
  const thumbSize = dims.trackHeight - dims.trackPadding * 2;
  const translateDistance = dims.trackWidth - thumbSize - dims.trackPadding * 2;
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

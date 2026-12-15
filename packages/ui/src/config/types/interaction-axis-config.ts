export interface InteractionAxisConfig {
  readonly press?:
    | {
        readonly scale?: number | undefined;
        readonly opacity?: number | undefined;
        readonly effect?: "ripple" | "tint" | "specular-shift" | "indent" | "none" | undefined;
      }
    | undefined;
  readonly hover?:
    | {
        readonly lift?: number | undefined;
        readonly glow?: number | undefined;
        readonly magnetism?: number | undefined;
      }
    | undefined;
  readonly focusRing?:
    | {
        readonly width?: number | undefined;
        readonly offset?: number | undefined;
        readonly style?: "solid" | "glow" | "double" | undefined;
        readonly visibility?: "keyboard-only" | "always" | undefined;
      }
    | undefined;
  readonly haptics?:
    | {
        readonly enabled?: boolean | undefined;
        readonly intensity?: "subtle" | "standard" | "crisp" | undefined;
      }
    | undefined;
  readonly audio?:
    | {
        readonly enabled?: boolean | undefined;
        readonly profile?: "none" | "subtle" | "tactile" | undefined;
      }
    | undefined;
  readonly gestures?:
    | {
        readonly enabled?: boolean | undefined;
        readonly swipeThresholdPx?: number | undefined;
        readonly swipeVelocityPxPerSec?: number | undefined;
        readonly longPressDelayMs?: number | undefined;
        readonly doubleTapWindowMs?: number | undefined;
        readonly pinchZoom?: boolean | undefined;
        readonly rubberBand?: boolean | undefined;
        readonly pullToRefresh?: boolean | undefined;
      }
    | undefined;
  readonly dragAndDrop?:
    | {
        readonly enabled?: boolean | undefined;
        readonly activationDistancePx?: number | undefined;
        readonly touchLongPressToDrag?: boolean | undefined;
        readonly dropPreviewStyle?: "line" | "ghost" | "slot" | undefined;
        readonly autoScrollEdgePx?: number | undefined;
      }
    | undefined;
  readonly resizing?:
    | {
        readonly enabled?: boolean | undefined;
        readonly handleHitWidthPx?: number | undefined;
        readonly snapToGridPx?: number | undefined;
        readonly doubleClickReset?: boolean | undefined;
        readonly showDimensionHud?: boolean | undefined;
      }
    | undefined;
  readonly scrubbing?:
    | {
        readonly enabled?: boolean | undefined;
        readonly sensitivity?: number | undefined;
        readonly fineMultiplier?: number | undefined;
        readonly coarseMultiplier?: number | undefined;
        readonly holdRepeatDelayMs?: number | undefined;
        readonly holdRepeatIntervalMs?: number | undefined;
      }
    | undefined;
}

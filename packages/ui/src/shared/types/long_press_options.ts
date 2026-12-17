import type { LongPressPoint } from "./long_press_point.js";

export interface LongPressOptions {
  readonly enabled?: boolean | undefined;
  readonly delayMs?: number | undefined;
  readonly touchOnly?: boolean | undefined;
  readonly moveThresholdPx?: number | undefined;
  readonly onLongPress: (point: LongPressPoint) => void;
  readonly onLongPressStart?: (() => void) | undefined;
  readonly onLongPressEnd?: ((completed: boolean) => void) | undefined;
}

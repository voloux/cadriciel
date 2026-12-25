import type { NativeLoopFrames } from "./native_loop_frames.js";

/** An endless animation, ready to be run by the `Animated` library of React Native. */
export interface NativeLoop extends NativeLoopFrames {
  /** How long one round takes. */
  readonly durationMs: number;
  readonly delayMs: number;
  /** Whether it moves at a constant speed, instead of slowing down at each point in `times`. */
  readonly isLinear: boolean;
}

/** What an endless animation changes. Each list has a value for every point in `times`. */
export interface NativeLoopFrames {
  /** Points of time in one round, from 0 to 1. */
  readonly times: readonly number[];
  readonly opacity?: readonly number[] | undefined;
  readonly rotate?: readonly string[] | undefined;
  readonly scale?: readonly number[] | undefined;
  readonly scaleX?: readonly number[] | undefined;
  /** Movement to the side in widths of the element. */
  readonly shiftX?: readonly number[] | undefined;
  readonly translateY?: readonly number[] | undefined;
}

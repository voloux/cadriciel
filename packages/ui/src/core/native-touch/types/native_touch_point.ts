/** The part of a finger on React Native that views need. */
export interface NativeTouchPoint {
  readonly identifier?: number | string | undefined;
  readonly pageX: number;
  readonly pageY: number;
  readonly timestamp?: number | undefined;
}

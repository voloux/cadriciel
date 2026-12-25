import type { BoxProps } from "./box_props.js";

/** What a box does with pointers, on React Native. */
export interface NativePointerOptions extends Pick<
  BoxProps,
  | "holdsTouch"
  | "onClick"
  | "onPointerCancel"
  | "onPointerDown"
  | "onPointerEnter"
  | "onPointerLeave"
  | "onPointerMove"
  | "onPointerUp"
> {
  readonly touchAction?: string | undefined;
}

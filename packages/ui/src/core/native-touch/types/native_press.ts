import type { NativePressHandlers } from "./native_press_handlers.js";

/** Props for a `Pressable` of React Native. */
export interface NativePress {
  readonly handlers: NativePressHandlers;
  /** Takes the view of the `Pressable`, to know whether a finger is released on it. */
  readonly attachNode: (node: unknown) => void;
}

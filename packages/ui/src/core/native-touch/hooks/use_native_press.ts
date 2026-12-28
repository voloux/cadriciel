import { useLayoutEffect, useMemo } from "react";

import { NativePressController } from "../controllers/native_press_controller.js";

import type { NativePress } from "../types/native_press.js";
import type { NativePressActions } from "../types/native_press_actions.js";

/** Lets a React Native `Pressable` be pressed on a box inside of it that is dragged as well. */
export function useNativePress({
  onPress,
  onPressIn,
  onPressOut,
}: NativePressActions): NativePress {
  const press = useMemo(() => new NativePressController(), []);
  useLayoutEffect(() => {
    press.syncActions({ onPress, onPressIn, onPressOut });
  }, [onPress, onPressIn, onPressOut, press]);
  return press;
}

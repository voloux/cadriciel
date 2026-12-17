import { useEffect } from "react";
import { Keyboard, Platform } from "react-native";

import { useMvcController } from "@voloux/ui/core";

import { KeyboardHeightController } from "../../controllers/keyboard_height_controller.js";

import type { KeyboardHeightState } from "../../types/keyboard_height_state.js";

export function useKeyboardHeight(): number {
  const [state, controller] = useMvcController<KeyboardHeightState, KeyboardHeightController>(
    () => new KeyboardHeightController(0),
  );

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (event) => {
      controller.setHeight(event.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      controller.setHeight(0);
    });

    return (): void => {
      showSub.remove();
      hideSub.remove();
    };
  }, [controller]);

  return state.height;
}

import { useMemo, useSyncExternalStore } from "react";

import { FocusScopePrimitiveController } from "../../components/focus-scope-primitive/controllers/focus_scope_primitive_controller.js";
import { ViewportKeyboardController } from "../../controllers/viewport_keyboard_controller.js";

export function useKeyboardHeight(): number {
  const keyboard = useMemo(
    () =>
      new ViewportKeyboardController(() => FocusScopePrimitiveController.getDeepActiveElement()),
    [],
  );
  return useSyncExternalStore(
    keyboard.subscribe,
    keyboard.getHeight,
    ViewportKeyboardController.getServerHeight,
  );
}

import { useKeyboardHeight as useWebKeyboardHeight } from "./use_keyboard_height.web.js";

export function useKeyboardHeight(): number {
  return useWebKeyboardHeight();
}

/**
 * Returns true when a keyboard event occurred during an active IME composition session (including
 * Safari's legacy `keyCode === 229` signal) so Enter or Escape commits the IME candidate instead of
 * triggering form submission or overlay dismissal.
 */
export function isComposingKeyEvent(event: unknown): boolean {
  if (typeof event !== "object" || event === null) {
    return false;
  }
  if (Reflect.get(event, "isComposing") === true) {
    return true;
  }
  if (Reflect.get(event, "key") === "Process") {
    return true;
  }
  if (Reflect.get(event, "keyCode") === 229) {
    return true;
  }
  const nativeEvent: unknown = Reflect.get(event, "nativeEvent");
  if (typeof nativeEvent === "object" && nativeEvent !== null) {
    if (Reflect.get(nativeEvent, "isComposing") === true) {
      return true;
    }
    if (Reflect.get(nativeEvent, "key") === "Process") {
      return true;
    }
    if (Reflect.get(nativeEvent, "keyCode") === 229) {
      return true;
    }
  }
  return false;
}

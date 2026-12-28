/** Moves an element with the pointer that drags it, in browsers and on React Native. */
export function applyDragStyle(node: unknown, transform: string, transition: string): void {
  if (typeof node !== "object" || node === null) {
    return;
  }
  const style: unknown = Reflect.get(node, "style");
  if (typeof style === "object" && style !== null) {
    Reflect.set(style, "transform", transform);
    Reflect.set(style, "transition", transition);
    return;
  }
  const setNativeProps: unknown = Reflect.get(node, "setNativeProps");
  if (typeof setNativeProps === "function") {
    // Views of React Native move without a transition.
    Reflect.apply(setNativeProps, node, [{ style: { transform } }]);
  }
}

/** The elements, or native views, that a pointer event passes, from the innermost one outward. */
export function readEventPath(event: object): readonly unknown[] {
  const nativeEvent: unknown = Reflect.get(event, "nativeEvent") ?? event;
  const composedPath: unknown =
    typeof nativeEvent === "object" && nativeEvent !== null
      ? Reflect.get(nativeEvent, "composedPath")
      : undefined;
  const path: unknown =
    typeof composedPath === "function" ? Reflect.apply(composedPath, nativeEvent, []) : [];
  return Array.isArray(path) ? path : [];
}

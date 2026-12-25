import { readProperty } from "./read_property.js";

/**
 * The value in what a control passes to its `onChange`: the event of a native control, or the value
 * itself. `source` is the native control, which may know why its value is not valid.
 */
export function readControlValue(payload: unknown): {
  readonly value: unknown;
  readonly source: unknown;
} {
  // React Native's text input.
  const nativeText = readProperty(readProperty(payload, "nativeEvent"), "text");
  if (typeof nativeText === "string") {
    return { value: nativeText, source: undefined };
  }
  const target = readProperty(payload, "target");
  if (typeof target !== "object" || target === null) {
    return { value: payload, source: undefined };
  }
  return {
    value: readProperty(target, readProperty(target, "type") === "checkbox" ? "checked" : "value"),
    source: target,
  };
}

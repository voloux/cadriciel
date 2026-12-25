import type { NodeBounds } from "../types/node_bounds.js";

/** Measures elements of a browser and views of React Native where pointer events see them. */
export class NodeBoundsReader {
  static read(node: unknown): NodeBounds | null {
    if (typeof node !== "object" || node === null) {
      return null;
    }
    const getRect: unknown = Reflect.get(node, "getBoundingClientRect");
    if (typeof getRect === "function") {
      const rect: unknown = Reflect.apply(getRect, node, []);
      return typeof rect === "object" && rect !== null
        ? NodeBoundsReader.#toBounds(
            Reflect.get(rect, "left"),
            Reflect.get(rect, "top"),
            Reflect.get(rect, "width") ??
              NodeBoundsReader.#subtract(Reflect.get(rect, "right"), Reflect.get(rect, "left")),
            Reflect.get(rect, "height") ??
              NodeBoundsReader.#subtract(Reflect.get(rect, "bottom"), Reflect.get(rect, "top")),
          )
        : null;
    }

    const measure: unknown = Reflect.get(node, "measure");
    const result: { bounds: NodeBounds | null } = { bounds: null };
    if (typeof measure === "function") {
      // The new architecture of React Native answers at once.
      Reflect.apply(measure, node, [
        (...[, , width, height, pageX, pageY]: readonly unknown[]): void => {
          result.bounds = NodeBoundsReader.#toBounds(pageX, pageY, width, height);
        },
      ]);
    }
    return result.bounds;
  }

  static #subtract(end: unknown, start: unknown): number | undefined {
    return typeof end === "number" && typeof start === "number" ? end - start : undefined;
  }

  static #toBounds(
    left: unknown,
    top: unknown,
    width: unknown,
    height: unknown,
  ): NodeBounds | null {
    return typeof left === "number" &&
      typeof top === "number" &&
      typeof width === "number" &&
      typeof height === "number"
      ? { left, top, width, height, right: left + width, bottom: top + height }
      : null;
  }
}

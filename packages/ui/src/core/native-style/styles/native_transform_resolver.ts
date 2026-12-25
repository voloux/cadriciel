import { CssValueReader } from "../../mvc/utils/css_value_reader.js";
import { NativeTextStyleResolver } from "./native_text_style_resolver.js";

/** Reads `transform` and `transform-origin` for React Native. */
export class NativeTransformResolver {
  static readonly #FUNCTION = /([a-zA-Z0-9]+)\(([^)]+)\)/g;
  static readonly #PERCENT = /^-?\d+(?:\.\d+)?%$/;
  static readonly #ORIGINS: ReadonlyMap<string, number | string> = new Map<string, number | string>(
    [
      ["left", 0],
      ["top", 0],
      ["center", "50%"],
      ["right", "100%"],
      ["bottom", "100%"],
    ],
  );

  static read(transform: string): ReadonlyArray<Record<string, unknown>> | undefined {
    const steps: Array<Record<string, unknown>> = [];
    for (const match of transform.matchAll(NativeTransformResolver.#FUNCTION)) {
      const [first = "", second] = (match[2] ?? "").split(",").map((part) => part.trim());
      steps.push(...NativeTransformResolver.#readStep(match[1] ?? "", first, second));
    }
    return steps.length > 0 ? steps : undefined;
  }

  /** The distances from the left and from the top, and none towards the viewer. */
  static readOrigin(
    transformOrigin: unknown,
  ): readonly [number | string, number | string, 0] | undefined {
    const [first = "center", second = "center"] = CssValueReader.split(transformOrigin);
    const isTopFirst = /^(?:top|bottom)$/u.test(first) || /^(?:left|right)$/u.test(second);
    const left = NativeTransformResolver.#readDistance(isTopFirst ? second : first);
    const top = NativeTransformResolver.#readDistance(isTopFirst ? first : second);
    return left === undefined || top === undefined ? undefined : [left, top, 0];
  }

  static #readDistance(value: string): number | string | undefined {
    return (
      NativeTransformResolver.#ORIGINS.get(value) ??
      (NativeTransformResolver.#PERCENT.test(value)
        ? value
        : NativeTextStyleResolver.parsePixels(value))
    );
  }

  static #readStep(
    name: string,
    first: string,
    second: string | undefined,
  ): ReadonlyArray<Record<string, unknown>> {
    switch (name) {
      case "translate":
      case "translate3d": {
        return [
          ...NativeTransformResolver.#readStep("translateX", first, undefined),
          ...NativeTransformResolver.#readStep("translateY", second ?? "", undefined),
        ];
      }
      case "translateX":
      case "translateY": {
        const offset = NativeTransformResolver.#PERCENT.test(first)
          ? first
          : NativeTextStyleResolver.parsePixels(first);
        return offset === undefined ? [] : [{ [name]: offset }];
      }
      case "scale": {
        return second === undefined
          ? NativeTransformResolver.#readScale("scale", first)
          : [
              ...NativeTransformResolver.#readScale("scaleX", first),
              ...NativeTransformResolver.#readScale("scaleY", second),
            ];
      }
      case "scaleX":
      case "scaleY": {
        return NativeTransformResolver.#readScale(name, first);
      }
      case "rotate": {
        return first.length > 0 ? [{ rotate: first }] : [];
      }
      default: {
        return [];
      }
    }
  }

  static #readScale(name: string, value: string): ReadonlyArray<Record<string, unknown>> {
    const factor = Number(value);
    return value.length > 0 && Number.isFinite(factor) ? [{ [name]: factor }] : [];
  }
}

import { CssValueReader } from "../../mvc/utils/css_value_reader.js";
import { UNKNOWN_CSS_FUNCTION } from "../constants/unknown_css_function.js";

/** Reads the part of a CSS `background-image` that React Native can draw. */
export class NativeGradientReader {
  static readonly #GRADIENT = /^(?:linear|radial)-gradient\(/i;

  /** Linear and radial gradients with plain colors, or `undefined` when there are none. */
  static read(backgroundImage: unknown): string | undefined {
    const layers = CssValueReader.splitList(backgroundImage).filter(
      (layer) => NativeGradientReader.#GRADIENT.test(layer) && !UNKNOWN_CSS_FUNCTION.test(layer),
    );
    return layers.length > 0 ? layers.join(", ") : undefined;
  }
}

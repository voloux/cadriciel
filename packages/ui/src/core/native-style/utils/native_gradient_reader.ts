/** Reads the part of a CSS `background-image` that React Native can draw. */
export class NativeGradientReader {
  static readonly #GRADIENT = /^(?:linear|radial)-gradient\(/i;
  static readonly #UNKNOWN_VALUE =
    /\b(?:var|calc|min|max|clamp|env|oklch|oklab|lch|lab|color|color-mix|light-dark)\(/i;

  /** Linear and radial gradients with plain colors, or `undefined` when there are none. */
  static read(backgroundImage: unknown): string | undefined {
    if (typeof backgroundImage !== "string") {
      return undefined;
    }
    const layers = NativeGradientReader.#splitLayers(backgroundImage).filter(
      (layer) =>
        NativeGradientReader.#GRADIENT.test(layer) &&
        !NativeGradientReader.#UNKNOWN_VALUE.test(layer),
    );
    return layers.length > 0 ? layers.join(", ") : undefined;
  }

  static #splitLayers(value: string): readonly string[] {
    const layers: string[] = [];
    let depth = 0;
    let start = 0;
    for (let index = 0; index < value.length; index += 1) {
      const character = value[index];
      if (character === "(") {
        depth += 1;
      } else if (character === ")") {
        depth -= 1;
      } else if (character === "," && depth === 0) {
        layers.push(value.slice(start, index).trim());
        start = index + 1;
      }
    }
    layers.push(value.slice(start).trim());
    return layers;
  }
}

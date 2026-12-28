/**
 * Resolves the `gap` and `padding` of layout components: pixels, a step of the brand's spacing
 * scale (`"3"`), a size name (`"md"`), or any other CSS length.
 */
export class SpacingValueResolver {
  static readonly #STEP_BY_SIZE: Readonly<Record<string, string>> = {
    xs: "1",
    sm: "2",
    md: "4",
    lg: "6",
    xl: "8",
    "2xl": "12",
  };

  static resolve(
    value: number | string | undefined,
    spacing: Readonly<Record<string, number>>,
  ): number | string | undefined {
    if (typeof value !== "string") {
      return value;
    }
    return spacing[SpacingValueResolver.#STEP_BY_SIZE[value] ?? value] ?? value;
  }

  /** For places that calculate with the result. Lengths other than pixels give `undefined`. */
  static resolvePixels(
    value: number | string | undefined,
    spacing: Readonly<Record<string, number>>,
  ): number | undefined {
    const resolved = SpacingValueResolver.resolve(value, spacing);
    if (typeof resolved !== "string") {
      return resolved;
    }
    const pixels = /^((?:\d*\.)?\d+)px$/.exec(resolved.trim())?.[1];
    return pixels === undefined ? undefined : Number(pixels);
  }
}

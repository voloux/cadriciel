/** Takes the values of CSS styles apart, such as the two lengths of `padding: "8px 14px"`. */
export class CssValueReader {
  /** A value between spaces. A function such as `calc(100% - 8px)` is one value. */
  static readonly #VALUE = /(?:[^\s()]|\((?:[^()]|\([^()]*\))*\))+/gu;

  /** The values between spaces, or none when the style is not made of text. */
  static split(value: unknown): readonly string[] {
    return typeof value === "string" ? (value.match(CssValueReader.#VALUE) ?? []) : [];
  }

  /** The values between commas, such as the layers of a background or several shadows. */
  static splitList(value: unknown): readonly string[] {
    if (typeof value !== "string") {
      return [];
    }
    const items: string[] = [];
    let depth = 0;
    let start = 0;
    for (let index = 0; index < value.length; index += 1) {
      const character = value[index];
      if (character === "(") {
        depth += 1;
      } else if (character === ")") {
        depth -= 1;
      } else if (character === "," && depth === 0) {
        items.push(value.slice(start, index).trim());
        start = index + 1;
      }
    }
    items.push(value.slice(start).trim());
    return items;
  }

  static hasSeveralValues(value: unknown): boolean {
    return CssValueReader.split(value).length > 1;
  }

  /**
   * The values for top, right, bottom, and left, or for the corners from the top left one
   * clockwise. The first two are also the values for the start and the end.
   */
  static readSides(value: unknown): readonly [unknown, unknown, unknown, unknown] {
    const values = CssValueReader.split(value);
    // Corners in the shape of an ellipse have two radii each, which are listed for all corners.
    const [top = value, right = top, bottom = top, left = right] = values.includes("/")
      ? []
      : values;
    return [top, right, bottom, left];
  }
}

/**
 * Reads a style in the order of its entries. As in a stylesheet, a shorthand replaces those of its
 * parts that stand before it. So `padding` in the style of an app sets every side of a component,
 * also when the component gives its sides one by one.
 */
export class StyleCascade {
  static readonly #AXES = [
    ["Block", ["Top", "Bottom", "BlockStart", "BlockEnd"]],
    ["Inline", ["Left", "Right", "InlineStart", "InlineEnd"]],
  ] as const;

  static readonly #BORDER_PARTS = ["Color", "Style", "Width"] as const;

  /** Each shorthand with everything that it sets. */
  static readonly #PARTS: ReadonlyMap<string, readonly string[]> = new Map<
    string,
    readonly string[]
  >([
    ...StyleCascade.#listSides("padding", ""),
    ...StyleCascade.#listSides("margin", ""),
    ...StyleCascade.#BORDER_PARTS.flatMap((part) => StyleCascade.#listSides("border", part)),
    [
      "border",
      StyleCascade.#BORDER_PARTS.flatMap((part) =>
        StyleCascade.#listSides("border", part).flatMap(([name, sides]) => [name, ...sides]),
      ),
    ],
    [
      "borderRadius",
      [
        "borderTopLeftRadius",
        "borderTopRightRadius",
        "borderBottomLeftRadius",
        "borderBottomRightRadius",
        "borderStartStartRadius",
        "borderStartEndRadius",
        "borderEndStartRadius",
        "borderEndEndRadius",
      ],
    ],
    [
      "inset",
      [
        "insetBlock",
        "insetInline",
        "top",
        "right",
        "bottom",
        "left",
        "insetBlockStart",
        "insetBlockEnd",
        "insetInlineStart",
        "insetInlineEnd",
      ],
    ],
    ["insetBlock", ["top", "bottom", "insetBlockStart", "insetBlockEnd"]],
    ["insetInline", ["left", "right", "insetInlineStart", "insetInlineEnd"]],
    ["gap", ["rowGap", "columnGap"]],
    ["overflow", ["overflowX", "overflowY"]],
    ["flex", ["flexGrow", "flexShrink", "flexBasis"]],
    ["outline", ["outlineColor", "outlineStyle", "outlineWidth"]],
    [
      "background",
      [
        "backgroundAttachment",
        "backgroundClip",
        "backgroundColor",
        "backgroundImage",
        "backgroundOrigin",
        "backgroundPosition",
        "backgroundRepeat",
        "backgroundSize",
      ],
    ],
    [
      "textDecoration",
      [
        "textDecorationColor",
        "textDecorationLine",
        "textDecorationStyle",
        "textDecorationThickness",
      ],
    ],
  ]);

  /** The entries that count, in their order: without `undefined`, and without replaced parts. */
  static read(style: object): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(style)) {
      if (value !== undefined) {
        for (const part of StyleCascade.#PARTS.get(key) ?? []) {
          if (out[part] !== undefined) {
            Reflect.deleteProperty(out, part);
          }
        }
        out[key] = value;
      }
    }
    return out;
  }

  static #listSides(
    prefix: string,
    suffix: string,
  ): ReadonlyArray<readonly [string, readonly string[]]> {
    const axes = StyleCascade.#AXES.map(
      ([axis, sides]) =>
        [`${prefix}${axis}${suffix}`, sides.map((side) => `${prefix}${side}${suffix}`)] as const,
    );
    return [[`${prefix}${suffix}`, axes.flatMap(([name, sides]) => [name, ...sides])], ...axes];
  }
}

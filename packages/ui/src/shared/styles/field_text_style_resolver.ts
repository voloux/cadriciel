/** The text of a field, which is as large as the one of a button of the same size. */
export class FieldTextStyleResolver {
  static readonly #SIZES = { sm: 13, md: 14, lg: 15 } as const;

  /** `baseSize` is the size of body text, which the text of fields grows with. */
  static resolve(
    baseSize: number,
    size: "sm" | "md" | "lg" = "md",
  ): { readonly fontSize: number; readonly lineHeight: number } {
    const scaled = FieldTextStyleResolver.#SIZES[size] * (baseSize / 16);
    const fontSize = Math.round(scaled * 100) / 100;
    return { fontSize, lineHeight: Math.round(fontSize * 1.4) };
  }
}

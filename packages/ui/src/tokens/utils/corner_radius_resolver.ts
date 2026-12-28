/** Reads configured corner radii, and keeps rounded corners from cutting into what is inside them. */
export class CornerRadiusResolver {
  static readonly #REM_PX = 16;
  static readonly #LENGTH = /^(-?(?:\d*\.)?\d+)\s*(px|rem)?$/iu;

  /** A radius of `defaults.tokens` in pixels, or `undefined` when it is missing or no length. */
  static parse(value: string | undefined): number | undefined {
    const [, amount, unit] = CornerRadiusResolver.#LENGTH.exec(value?.trim() ?? "") ?? [];
    if (amount === undefined) {
      return undefined;
    }
    const scale = unit?.toLowerCase() === "rem" ? CornerRadiusResolver.#REM_PX : 1;
    return Math.max(0, Number(amount) * scale);
  }

  /**
   * `radius`, or the largest radius whose corners leave content alone that starts `inline` pixels
   * from the sides and `block` pixels from the top and bottom.
   */
  static fit(radius: number, inline: number, block: number = inline): number {
    return Math.min(radius, Math.floor(inline + block + Math.sqrt(2 * inline * block)));
  }
}

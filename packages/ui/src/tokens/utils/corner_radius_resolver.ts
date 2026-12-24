/** Keeps rounded corners from cutting into what is inside them. */
export class CornerRadiusResolver {
  /**
   * `radius`, or the largest radius whose corners leave content alone that starts `inline` pixels
   * from the sides and `block` pixels from the top and bottom.
   */
  static fit(radius: number, inline: number, block: number = inline): number {
    return Math.min(radius, Math.floor(inline + block + Math.sqrt(2 * inline * block)));
  }
}

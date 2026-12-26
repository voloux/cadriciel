/** A color of a configuration, taken apart. */
export interface ParsedColorInput {
  readonly space: "rgb" | "hsl" | "oklch";
  /**
   * Red, green, and blue up to 255. Or hue in degrees, saturation, and lightness in percent. Or
   * lightness up to 1, chroma, and hue in degrees.
   */
  readonly channels: readonly [number, number, number];
  readonly alpha: number;
}

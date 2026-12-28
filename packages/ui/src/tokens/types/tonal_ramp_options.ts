export interface TonalRampOptions {
  /** OKLCH lightness of a custom dark canvas that anchors the neutral surface steps. */
  readonly canvasLightness?: number | undefined;
  /** Keep the seed exact on `step9` and `step11` wherever it is usable. */
  readonly preserveExactSeed?: boolean | undefined;
  /**
   * The seed was configured for this scheme specifically (`color.brand.light` or
   * `color.brand.dark`), so it stays on `step9` even when it is hard to tell from the canvas.
   */
  readonly explicitForScheme?: boolean | undefined;
  /** Opaque `[canvas, surface, surfaceRecessed]` fills that text and solid fills are drawn on. */
  readonly surfaces?: readonly string[] | undefined;
}

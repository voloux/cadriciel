export interface MinimumWidthProps {
  /** Width in pixels the column has at least, as long as there is room for it. */
  readonly width: number;
  /** The gap between the parts of the column, so that the line itself takes no room. */
  readonly gap?: number | undefined;
}

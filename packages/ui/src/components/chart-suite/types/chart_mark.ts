/** Where a chart draws one category, in pixels from the top left corner of the stage. */
export interface ChartMark {
  /** The point that the axis label and the tooltip belong to. */
  readonly x: number;
  readonly y: number;
  /** The area that stands for the category when it has the focus. */
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

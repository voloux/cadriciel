export interface ChartAxisLabel {
  readonly index: number;
  readonly text: string;
  /** Distance to the label before it, or to the start of the axis. */
  readonly offset: number;
  readonly width: number;
  readonly align: "left" | "center" | "right";
  readonly lines: number;
}

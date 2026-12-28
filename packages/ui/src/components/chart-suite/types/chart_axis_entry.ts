/** A label that may be drawn on an axis: where it belongs and the room it needs to be read. */
export interface ChartAxisEntry {
  readonly index: number;
  readonly text: string;
  readonly x: number;
  readonly room: number;
}

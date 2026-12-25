/** Sizes read from the rendered table, `null` while they are unknown. */
export interface DataTableMeasurements {
  readonly viewportHeight: number | null;
  readonly viewportWidth: number | null;
  readonly headerHeight: number | null;
}

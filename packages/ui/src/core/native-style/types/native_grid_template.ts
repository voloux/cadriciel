import type { NativeGridTrack } from "./native_grid_track.js";

export interface NativeGridTemplate {
  readonly tracks: readonly NativeGridTrack[];
  /**
   * Set for `repeat(auto-fit | auto-fill, …)`: as many columns of this width as the grid has room
   * for.
   */
  readonly minColumnWidth?: number | undefined;
  /** `auto-fit`: columns without an item give their room to the others. */
  readonly collapsesEmptyTracks?: boolean | undefined;
}

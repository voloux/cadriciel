export interface DataTablePinLayout {
  readonly leftOffsets: ReadonlyMap<string, number>;
  readonly rightOffsets: ReadonlyMap<string, number>;
  readonly lastLeftPinnedId: string | undefined;
  readonly firstRightPinnedId: string | undefined;
  /** Room that the columns pinned to the start cover, with the columns of controls before them. */
  readonly leftWidth: number;
  /** Room that the columns pinned to the end cover. */
  readonly rightWidth: number;
}

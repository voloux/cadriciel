export interface DataTablePinLayout {
  readonly leftOffsets: ReadonlyMap<string, number>;
  readonly rightOffsets: ReadonlyMap<string, number>;
  readonly lastLeftPinnedId: string | undefined;
  readonly firstRightPinnedId: string | undefined;
}

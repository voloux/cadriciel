export interface RangeMachine {
  readonly getValues: () => readonly [number] | readonly [number, number];
  readonly setThumbValue: (
    thumbIndex: 0 | 1,
    rawValue: number,
  ) => readonly [number] | readonly [number, number];
  readonly panTrack: (delta: number) => readonly [number] | readonly [number, number];
  readonly getPercentages: () => readonly [number] | readonly [number, number];
  readonly shouldMergeTooltips: (trackWidthPx: number, minTooltipGapPx?: number) => boolean;
}

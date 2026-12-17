export interface StatCardState {
  readonly hoveredPointIndex: number | null;
  readonly isScrubbing: boolean;
  readonly sparklineWidth: number;
  readonly sparklineDrawn: boolean;
  readonly cardFocused: boolean;
}

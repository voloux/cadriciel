export interface SegmentState {
  readonly selected: boolean;
  /** Whether a sliding indicator is drawn behind the segment, so it needs no fill of its own. */
  readonly hasIndicator?: boolean | undefined;
  readonly hovered?: boolean | undefined;
  /** Ring to draw while the segment has visible focus. */
  readonly focusRingShadow?: string | undefined;
}

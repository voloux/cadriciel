export interface SegmentScrubSession {
  readonly pointerId: number;
  readonly startX: number;
  activated: boolean;
  lastIndex: number;
}

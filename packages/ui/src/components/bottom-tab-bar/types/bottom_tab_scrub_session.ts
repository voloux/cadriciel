export interface BottomTabScrubSession {
  readonly pointerId: number;
  readonly startX: number;
  scrubbing: boolean;
  lastSelectedId: string;
}

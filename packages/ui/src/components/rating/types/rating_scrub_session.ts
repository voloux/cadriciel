export interface RatingScrubSession {
  readonly pointerId: number;
  readonly startX: number;
  activated: boolean;
  lastValue: number;
}

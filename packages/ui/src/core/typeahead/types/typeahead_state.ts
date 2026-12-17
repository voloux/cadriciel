export interface TypeaheadState {
  readonly buffer: string;
  readonly lastMatchIndex: number;
  readonly lastTimestampMs: number;
}

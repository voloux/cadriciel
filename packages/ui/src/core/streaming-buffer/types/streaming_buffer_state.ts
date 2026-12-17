export interface StreamingBufferState {
  readonly committed: string;
  readonly pendingLength: number;
  readonly complete: boolean;
}

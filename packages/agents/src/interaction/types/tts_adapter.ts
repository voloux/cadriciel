export interface TtsAdapter {
  readonly profileId: string;
  readonly synthesizeStream: (
    text: string,
    signal: AbortSignal,
  ) => AsyncIterable<{
    readonly chunkIndex: number;
    readonly audioChunk: Uint8Array;
    readonly textSegment: string;
  }>;
}

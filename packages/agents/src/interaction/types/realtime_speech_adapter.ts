import type { AudioFrame } from "./audio_frame.js";

export interface RealtimeSpeechAdapter {
  readonly profileId: string;
  readonly converseStream: (
    inputFrames: readonly AudioFrame[],
    signal: AbortSignal,
  ) => AsyncIterable<{
    readonly chunkIndex: number;
    readonly audioChunk: Uint8Array;
    readonly textSegment: string;
  }>;
}

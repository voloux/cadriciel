import type { TtsAdapter } from "../types/tts_adapter.js";

export class MockTtsAdapter implements TtsAdapter {
  readonly profileId: string;
  readonly #firstChunkLatencyMs: number;
  readonly #chunkDelayMs: number;

  constructor(profileId = "tts-enterprise-v1", firstChunkLatencyMs = 2, chunkDelayMs = 2) {
    this.profileId = profileId;
    this.#firstChunkLatencyMs = firstChunkLatencyMs;
    this.#chunkDelayMs = chunkDelayMs;
  }

  async *synthesizeStream(
    text: string,
    signal: AbortSignal,
  ): AsyncIterable<{
    readonly chunkIndex: number;
    readonly audioChunk: Uint8Array;
    readonly textSegment: string;
  }> {
    const words = text.split(/\s+/).filter((word) => word.length > 0);
    const segments = words.length > 0 ? words : [text];
    yield* this.#emitSegments(segments, 0, signal);
  }

  async *#emitSegments(
    segments: readonly string[],
    idx: number,
    signal: AbortSignal,
  ): AsyncIterable<{
    readonly chunkIndex: number;
    readonly audioChunk: Uint8Array;
    readonly textSegment: string;
  }> {
    const segment = segments[idx];
    if (segment === undefined || signal.aborted) {
      return;
    }
    const delay = idx === 0 ? this.#firstChunkLatencyMs : this.#chunkDelayMs;
    if (delay > 0) {
      await new Promise((resolve) => {
        setTimeout(resolve, delay);
      });
    }
    yield { chunkIndex: idx, audioChunk: Buffer.from(segment, "utf8"), textSegment: segment };
    yield* this.#emitSegments(segments, idx + 1, signal);
  }
}

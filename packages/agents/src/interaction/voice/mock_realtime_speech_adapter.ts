import type { AudioFrame } from "../types/audio_frame.js";
import type { RealtimeSpeechAdapter } from "../types/realtime_speech_adapter.js";

export class MockRealtimeSpeechAdapter implements RealtimeSpeechAdapter {
  readonly profileId: string;
  readonly #firstChunkLatencyMs: number;
  readonly #chunkDelayMs: number;

  constructor(profileId = "speech-realtime", firstChunkLatencyMs = 2, chunkDelayMs = 2) {
    this.profileId = profileId;
    this.#firstChunkLatencyMs = firstChunkLatencyMs;
    this.#chunkDelayMs = chunkDelayMs;
  }

  async *converseStream(
    inputFrames: readonly AudioFrame[],
    signal: AbortSignal,
  ): AsyncIterable<{
    readonly chunkIndex: number;
    readonly audioChunk: Uint8Array;
    readonly textSegment: string;
  }> {
    const prompt = inputFrames
      .map((frame) => frame.transcriptHint ?? "")
      .filter((hint) => hint.length > 0)
      .join(" ")
      .trim();
    const replySegments = [
      "Acknowledged",
      prompt.length > 0 ? prompt : "request",
      "proceeding",
      "now.",
    ];
    yield* this.#emitSegments(replySegments, 0, signal);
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

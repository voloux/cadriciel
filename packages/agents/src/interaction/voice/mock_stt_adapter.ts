import type { AudioFrame } from "../types/audio_frame.js";
import type { SttAdapter } from "../types/stt_adapter.js";

export class MockSttAdapter implements SttAdapter {
  readonly profileId: string;
  readonly #latencyMs: number;

  constructor(profileId = "stt-low-latency-v2", latencyMs = 2) {
    this.profileId = profileId;
    this.#latencyMs = latencyMs;
  }

  async transcribe(frames: readonly AudioFrame[]): Promise<string> {
    if (this.#latencyMs > 0) {
      await new Promise((resolve) => {
        setTimeout(resolve, this.#latencyMs);
      });
    } else {
      await Promise.resolve();
    }
    return frames
      .map((frame) => frame.transcriptHint ?? "")
      .filter((hint) => hint.length > 0)
      .join(" ")
      .trim();
  }
}

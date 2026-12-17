import type { AudioFrame } from "./audio_frame.js";

export interface SttAdapter {
  readonly profileId: string;
  readonly transcribe: (frames: readonly AudioFrame[]) => Promise<string>;
}

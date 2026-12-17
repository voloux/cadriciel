import type { AudioFrame } from "../types/audio_frame.js";

export class SemanticTurnDetector {
  static readonly INCOMPLETE_CLAUSE_ENDINGS =
    /(?:\b(?:and|or|but|because|so|that|which|if|then|um|uh)\s*|\.\.\.|,)$/i;

  readonly #minSilenceMs: number;

  constructor(minSilenceMs = 450) {
    this.#minSilenceMs = minSilenceMs;
  }

  evaluateTurnEnd(
    frames: readonly AudioFrame[],
    partialTranscript: string,
  ): {
    readonly isEndOfTurn: boolean;
    readonly reason: "complete_utterance" | "natural_pause" | "speech_active";
  } {
    if (frames.length === 0) {
      return { isEndOfTurn: false, reason: "speech_active" };
    }
    let lastSpeechMs = -1;
    let lastFrameMs = 0;
    for (const frame of frames) {
      lastFrameMs = frame.timestampMs;
      if (frame.isSpeech) {
        lastSpeechMs = frame.timestampMs;
      }
    }
    const trailingSilenceMs = lastSpeechMs === -1 ? 0 : lastFrameMs - lastSpeechMs;
    if (trailingSilenceMs < this.#minSilenceMs) {
      return { isEndOfTurn: false, reason: "speech_active" };
    }
    const trimmed = partialTranscript.trim();
    if (trimmed.length === 0 || SemanticTurnDetector.INCOMPLETE_CLAUSE_ENDINGS.test(trimmed)) {
      return { isEndOfTurn: false, reason: "natural_pause" };
    }
    return { isEndOfTurn: true, reason: "complete_utterance" };
  }
}

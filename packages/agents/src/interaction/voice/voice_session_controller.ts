import { performance } from "node:perf_hooks";

import { SemanticTurnDetector } from "./semantic_turn_detector.js";

import type { CanonicalMessage, ModelGateway } from "../../contracts/index.js";
import type { AudioFrame } from "../types/audio_frame.js";
import type { RealtimeSpeechAdapter } from "../types/realtime_speech_adapter.js";
import type { SttAdapter } from "../types/stt_adapter.js";
import type { TtsAdapter } from "../types/tts_adapter.js";
import type { VoiceTurnMetrics } from "../types/voice_turn_metrics.js";

export class VoiceSessionController {
  readonly #architecture: "cascaded" | "native-speech-to-speech";
  readonly #stt?: SttAdapter;
  readonly #tts?: TtsAdapter;
  readonly #modelGateway?: ModelGateway;
  readonly #realtimeAdapter?: RealtimeSpeechAdapter;
  readonly #turnDetector: SemanticTurnDetector;
  readonly #complianceAudioLog: Array<{
    readonly role: "user" | "assistant";
    readonly transcript: string;
    readonly timestampMs: number;
  }> = [];
  readonly #workingContext: CanonicalMessage[] = [];
  #activeAbort: AbortController | null = null;

  constructor(options: {
    readonly architecture: "cascaded" | "native-speech-to-speech";
    readonly stt?: SttAdapter;
    readonly tts?: TtsAdapter;
    readonly modelGateway?: ModelGateway;
    readonly realtimeAdapter?: RealtimeSpeechAdapter;
    readonly turnDetector?: SemanticTurnDetector;
  }) {
    this.#architecture = options.architecture;
    if (options.stt !== undefined) {
      this.#stt = options.stt;
    }
    if (options.tts !== undefined) {
      this.#tts = options.tts;
    }
    if (options.modelGateway !== undefined) {
      this.#modelGateway = options.modelGateway;
    }
    if (options.realtimeAdapter !== undefined) {
      this.#realtimeAdapter = options.realtimeAdapter;
    }
    this.#turnDetector = options.turnDetector ?? new SemanticTurnDetector();
  }

  get turnDetector(): SemanticTurnDetector {
    return this.#turnDetector;
  }

  getWorkingContext(): readonly CanonicalMessage[] {
    return [...this.#workingContext];
  }

  getComplianceAudioLog(): ReadonlyArray<{
    readonly role: "user" | "assistant";
    readonly transcript: string;
    readonly timestampMs: number;
  }> {
    return [...this.#complianceAudioLog];
  }

  triggerBargeIn(): number {
    const startedAtMs = performance.now();
    if (this.#activeAbort !== null) {
      this.#activeAbort.abort();
    }
    return startedAtMs;
  }

  async processVoiceTurn(input: {
    readonly runId: string;
    readonly tenantId: string;
    readonly capabilityProfile: string;
    readonly frames: readonly AudioFrame[];
    readonly bargeInAfterChunkIndex?: number;
  }): Promise<VoiceTurnMetrics> {
    const startMs = performance.now();
    this.#activeAbort = new AbortController();

    let firstAudioMs: number | null = null;
    const spokenSegments: string[] = [];
    let fullGeneratedText: string;
    let interrupted = false;
    let bargeInCancelMs: number | undefined;

    if (this.#architecture === "native-speech-to-speech") {
      if (this.#realtimeAdapter === undefined) {
        throw new Error("Native speech-to-speech mode requires a RealtimeSpeechAdapter.");
      }
      const userTranscript = input.frames
        .map((frame) => frame.transcriptHint ?? "")
        .filter((hint) => hint.length > 0)
        .join(" ");
      this.#complianceAudioLog.push({
        role: "user",
        transcript: userTranscript,
        timestampMs: Date.now(),
      });
      this.#workingContext.push({
        role: "user",
        content: [{ type: "text", text: userTranscript }],
      });

      const expectedSegments: string[] = [];
      for await (const chunk of this.#realtimeAdapter.converseStream(
        input.frames,
        this.#activeAbort.signal,
      )) {
        firstAudioMs ??= performance.now() - startMs;
        spokenSegments.push(chunk.textSegment);
        expectedSegments.push(chunk.textSegment);
        if (
          input.bargeInAfterChunkIndex !== undefined &&
          chunk.chunkIndex === input.bargeInAfterChunkIndex
        ) {
          const bargeStart = this.triggerBargeIn();
          interrupted = true;
          bargeInCancelMs = performance.now() - bargeStart;
          break;
        }
      }
      fullGeneratedText = expectedSegments.join(" ");
    } else {
      if (this.#stt === undefined || this.#tts === undefined || this.#modelGateway === undefined) {
        throw new Error("Cascaded voice mode requires SttAdapter, ModelGateway, and TtsAdapter.");
      }
      const userTranscript = await this.#stt.transcribe(input.frames);
      this.#complianceAudioLog.push({
        role: "user",
        transcript: userTranscript,
        timestampMs: Date.now(),
      });
      this.#workingContext.push({
        role: "user",
        content: [{ type: "text", text: userTranscript }],
      });

      let llmText = "";
      for await (const chunk of this.#modelGateway.invoke(
        {
          runId: input.runId,
          tenantId: input.tenantId,
          capabilityProfile: input.capabilityProfile,
          messages: this.#workingContext,
          maxCostRemainingUsd: 1,
        },
        this.#activeAbort.signal,
      )) {
        if (chunk.type === "text_delta" && chunk.textDelta !== undefined) {
          llmText += chunk.textDelta;
        }
      }
      fullGeneratedText = llmText;

      for await (const ttsChunk of this.#tts.synthesizeStream(
        fullGeneratedText,
        this.#activeAbort.signal,
      )) {
        firstAudioMs ??= performance.now() - startMs;
        spokenSegments.push(ttsChunk.textSegment);
        if (
          input.bargeInAfterChunkIndex !== undefined &&
          ttsChunk.chunkIndex === input.bargeInAfterChunkIndex
        ) {
          const bargeStart = this.triggerBargeIn();
          interrupted = true;
          bargeInCancelMs = performance.now() - bargeStart;
          break;
        }
      }
    }

    const spokenText = spokenSegments.join(" ").trim();
    const truncatedText =
      interrupted && fullGeneratedText.length > spokenText.length
        ? fullGeneratedText.slice(spokenText.length).trim()
        : undefined;

    this.#complianceAudioLog.push({
      role: "assistant",
      transcript: spokenText,
      timestampMs: Date.now(),
    });
    this.#workingContext.push({ role: "assistant", content: [{ type: "text", text: spokenText }] });
    this.#activeAbort = null;

    return {
      architecture: this.#architecture,
      timeToFirstAudioMs: firstAudioMs ?? performance.now() - startMs,
      ...(bargeInCancelMs !== undefined ? { bargeInCancelMs } : {}),
      interrupted,
      spokenText,
      ...(truncatedText !== undefined && truncatedText.length > 0 ? { truncatedText } : {}),
    };
  }
}

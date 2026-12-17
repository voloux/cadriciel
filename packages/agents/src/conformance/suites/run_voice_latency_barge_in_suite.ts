import { performance } from "node:perf_hooks";

import {
  MockRealtimeSpeechAdapter,
  MockSttAdapter,
  MockTtsAdapter,
  VoiceSessionController,
} from "../../interaction/index.js";
import { createLocalAgentPlatform } from "../../operations/index.js";

import type { VerificationGateResult } from "../types/verification_gate_result.js";

export async function runVoiceLatencyBargeInSuite(): Promise<VerificationGateResult> {
  const startMs = performance.now();
  const platform = createLocalAgentPlatform();

  const cascaded = new VoiceSessionController({
    architecture: "cascaded",
    stt: new MockSttAdapter("stt-low-latency-v2", 1),
    tts: new MockTtsAdapter("tts-enterprise-v1", 1, 1),
    modelGateway: platform.modelGateway,
  });

  const nativeS2s = new VoiceSessionController({
    architecture: "native-speech-to-speech",
    realtimeAdapter: new MockRealtimeSpeechAdapter("speech-realtime", 1, 1),
  });

  const frames = [
    {
      sequence: 1,
      timestampMs: 100,
      isSpeech: true,
      energyDb: -12,
      transcriptHint: "Check status",
    },
    { sequence: 2, timestampMs: 650, isSpeech: false, energyDb: -60 },
  ];

  const cascadedMetrics = await cascaded.processVoiceTurn({
    runId: "voice_cascaded",
    tenantId: "tenant-voice",
    capabilityProfile: "fast-extract",
    frames,
    bargeInAfterChunkIndex: 1,
  });

  const nativeMetrics = await nativeS2s.processVoiceTurn({
    runId: "voice_native",
    tenantId: "tenant-voice",
    capabilityProfile: "fast-extract",
    frames,
    bargeInAfterChunkIndex: 0,
  });

  const bargeInMs = Math.max(
    cascadedMetrics.bargeInCancelMs ?? 999,
    nativeMetrics.bargeInCancelMs ?? 999,
  );

  const passed =
    cascadedMetrics.timeToFirstAudioMs <= 750 &&
    nativeMetrics.timeToFirstAudioMs <= 350 &&
    cascadedMetrics.interrupted &&
    nativeMetrics.interrupted &&
    bargeInMs <= 150;

  return {
    gateName: "Voice turn latency and barge-in cancellation",
    passed,
    targetMetric: "Cascaded TTFA <= 750 ms; Native TTFA <= 350 ms; Barge-in <= 150 ms",
    observedMetric: `cascaded=${cascadedMetrics.timeToFirstAudioMs.toFixed(2)}ms, native=${nativeMetrics.timeToFirstAudioMs.toFixed(2)}ms, bargeIn=${bargeInMs.toFixed(2)}ms`,
    durationMs: Number((performance.now() - startMs).toFixed(2)),
  };
}

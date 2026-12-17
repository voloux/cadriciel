import { randomBytes } from "node:crypto";

import { SystemClock } from "../../contracts/index.js";
import { ContentGuardrailPipeline } from "../../security-compliance/index.js";

import type { ClockPort } from "../../contracts/index.js";
import type { OtelGenAiMetric } from "../types/otel_gen_ai_metric.js";
import type { OtelGenAiSpan } from "../types/otel_gen_ai_span.js";

export class OtelGenAiTracer {
  readonly #spans: OtelGenAiSpan[] = [];
  readonly #metrics: OtelGenAiMetric[] = [];
  readonly #clock: ClockPort;
  readonly #guardrails: ContentGuardrailPipeline;
  readonly #captureRawPayloads: boolean;

  constructor(options?: {
    readonly clock?: ClockPort;
    readonly guardrails?: ContentGuardrailPipeline;
    readonly captureRawPayloads?: boolean;
  }) {
    this.#clock = options?.clock ?? new SystemClock();
    this.#guardrails = options?.guardrails ?? new ContentGuardrailPipeline();
    this.#captureRawPayloads = options?.captureRawPayloads ?? false;
  }

  newTraceId(): string {
    return randomBytes(16).toString("hex");
  }

  newSpanId(): string {
    return randomBytes(8).toString("hex");
  }

  recordSpan(input: {
    readonly traceId: string;
    readonly spanId?: string;
    readonly parentSpanId?: string;
    readonly name: OtelGenAiSpan["name"];
    readonly startTimeMs: number;
    readonly endTimeMs?: number;
    readonly status?: "ok" | "error";
    readonly attributes: Readonly<Record<string, string | number | boolean>>;
    readonly rawPayload?: string;
    readonly events?: ReadonlyArray<{
      readonly name: string;
      readonly timestampMs: number;
      readonly attributes: Readonly<Record<string, string | number | boolean>>;
    }>;
  }): OtelGenAiSpan {
    const endTimeMs = input.endTimeMs ?? this.#clock.nowMs();
    const attrs: Record<string, string | number | boolean> = {
      "gen_ai.operation.name": input.name,
      ...input.attributes,
    };

    if (this.#captureRawPayloads && input.rawPayload !== undefined) {
      const scan = this.#guardrails.scanText(input.rawPayload, {
        detectSecrets: true,
        redactPii: true,
        detectPromptInjection: false,
      });
      attrs["gen_ai.content.redacted_payload"] = scan.sanitizedText;
    }

    const span: OtelGenAiSpan = {
      traceId: input.traceId,
      spanId: input.spanId ?? this.newSpanId(),
      ...(input.parentSpanId !== undefined ? { parentSpanId: input.parentSpanId } : {}),
      name: input.name,
      startTimeMs: input.startTimeMs,
      endTimeMs,
      status: input.status ?? "ok",
      attributes: attrs,
      events: [...(input.events ?? [])],
    };
    this.#spans.push(span);

    const durationSec = Math.max(0, (endTimeMs - input.startTimeMs) / 1000);
    this.#metrics.push({
      name: "gen_ai.client.operation.duration",
      kind: "histogram",
      unit: "s",
      value: durationSec,
      attributes: {
        "gen_ai.operation.name": input.name,
        ...(typeof attrs["gen_ai.system"] === "string"
          ? { "gen_ai.system": attrs["gen_ai.system"] }
          : {}),
        ...(typeof attrs["gen_ai.request.model"] === "string"
          ? { "gen_ai.request.model": attrs["gen_ai.request.model"] }
          : {}),
      },
      timestampMs: endTimeMs,
    });

    const inputTokens = attrs["gen_ai.usage.input_tokens"];
    if (typeof inputTokens === "number") {
      this.#metrics.push({
        name: "gen_ai.client.token.usage",
        kind: "histogram",
        unit: "{token}",
        value: inputTokens,
        attributes: {
          "gen_ai.operation.name": input.name,
          "gen_ai.token.type": "input",
          ...(typeof attrs["gen_ai.system"] === "string"
            ? { "gen_ai.system": attrs["gen_ai.system"] }
            : {}),
        },
        timestampMs: endTimeMs,
      });
    }
    const outputTokens = attrs["gen_ai.usage.output_tokens"];
    if (typeof outputTokens === "number") {
      this.#metrics.push({
        name: "gen_ai.client.token.usage",
        kind: "histogram",
        unit: "{token}",
        value: outputTokens,
        attributes: {
          "gen_ai.operation.name": input.name,
          "gen_ai.token.type": "output",
          ...(typeof attrs["gen_ai.system"] === "string"
            ? { "gen_ai.system": attrs["gen_ai.system"] }
            : {}),
        },
        timestampMs: endTimeMs,
      });
    }

    return span;
  }

  attachSpanAttributes(
    spanId: string,
    extra: Readonly<Record<string, string | number | boolean>>,
  ): boolean {
    const idx = this.#spans.findIndex((span) => span.spanId === spanId);
    const existing = idx === -1 ? undefined : this.#spans[idx];
    if (existing === undefined) {
      return false;
    }
    this.#spans[idx] = { ...existing, attributes: { ...existing.attributes, ...extra } };
    return true;
  }

  getSpans(traceId?: string): readonly OtelGenAiSpan[] {
    return traceId === undefined
      ? [...this.#spans]
      : this.#spans.filter((span) => span.traceId === traceId);
  }

  getMetrics(): readonly OtelGenAiMetric[] {
    return [...this.#metrics];
  }
}

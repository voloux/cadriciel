import { ContentGuardrailPipeline } from "../../security-compliance/index.js";

import type { OtelGenAiMetric } from "../types/otel_gen_ai_metric.js";
import type { OtelGenAiSpan } from "../types/otel_gen_ai_span.js";
import type { WeaverValidationReport } from "../types/weaver_validation_report.js";

export class OtelWeaverValidator {
  static readonly REQUIRED_ATTRIBUTES_BY_SPAN: Readonly<
    Record<OtelGenAiSpan["name"], readonly string[]>
  > = {
    invoke_agent: ["gen_ai.operation.name", "gen_ai.agent.name", "gen_ai.system"],
    chat: [
      "gen_ai.operation.name",
      "gen_ai.system",
      "gen_ai.request.model",
      "gen_ai.usage.input_tokens",
      "gen_ai.usage.output_tokens",
    ],
    execute_tool: ["gen_ai.operation.name", "gen_ai.tool.name", "gen_ai.tool.call.id"],
    embeddings: ["gen_ai.operation.name", "gen_ai.system", "gen_ai.request.model"],
  };

  static validate(
    spans: readonly OtelGenAiSpan[],
    metrics: readonly OtelGenAiMetric[],
  ): WeaverValidationReport {
    const violations: string[] = [];
    const guardrails = new ContentGuardrailPipeline();

    for (const span of spans) {
      const required = OtelWeaverValidator.REQUIRED_ATTRIBUTES_BY_SPAN[span.name];
      for (const attr of required) {
        if (!(attr in span.attributes)) {
          violations.push(
            `Span "${span.name}" (${span.spanId}) missing required attribute "${attr}".`,
          );
        }
      }
      if (span.attributes["gen_ai.operation.name"] !== span.name) {
        violations.push(
          `Span "${span.name}" (${span.spanId}) has mismatched gen_ai.operation.name.`,
        );
      }
      if (span.endTimeMs < span.startTimeMs) {
        violations.push(`Span "${span.name}" (${span.spanId}) has negative duration.`);
      }
      for (const [key, val] of Object.entries(span.attributes)) {
        if (typeof val === "string") {
          const scan = guardrails.scanText(val, {
            detectSecrets: true,
            redactPii: false,
            detectPromptInjection: false,
          });
          if (scan.findings.some((finding) => finding.kind === "secret")) {
            violations.push(
              `Span "${span.name}" (${span.spanId}) leaked unredacted secret in attribute "${key}".`,
            );
          }
        }
      }
    }

    for (const metric of metrics) {
      if (metric.name === "gen_ai.client.operation.duration" && metric.unit !== "s") {
        violations.push(`Metric "${metric.name}" must use unit "s" (got "${metric.unit}").`);
      }
      if (metric.name === "gen_ai.client.token.usage" && metric.unit !== "{token}") {
        violations.push(`Metric "${metric.name}" must use unit "{token}" (got "${metric.unit}").`);
      }
      if (metric.value < 0) {
        violations.push(`Metric "${metric.name}" has negative observation (${metric.value}).`);
      }
    }

    return {
      passed: violations.length === 0,
      checkedSpans: spans.length,
      checkedMetrics: metrics.length,
      violations,
    };
  }
}

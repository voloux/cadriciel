export interface OtelGenAiMetric {
  readonly name: "gen_ai.client.operation.duration" | "gen_ai.client.token.usage";
  readonly kind: "histogram";
  readonly unit: "s" | "{token}";
  readonly value: number;
  readonly attributes: Readonly<Record<string, string | number | boolean>>;
  readonly timestampMs: number;
}

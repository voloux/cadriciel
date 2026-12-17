export interface MetricRecord {
  readonly kind: "histogram" | "counter" | "gauge";
  readonly name: string;
  readonly value: number;
  readonly labels: Readonly<Record<string, string>>;
  readonly timestampMs: number;
}

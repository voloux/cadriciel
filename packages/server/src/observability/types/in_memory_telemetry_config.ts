export interface InMemoryTelemetryConfig {
  readonly unboundedLabels?: readonly string[] | ReadonlySet<string>;
  readonly maxLabelValueLength?: number;
}

import { OtlpTelemetryAdapter } from "../adapters/otlp_telemetry_adapter.js";

export function otlpTelemetry(config: {
  readonly endpoint: string;
  readonly sampleRate?: number;
  readonly maxBatchSize?: number;
}): OtlpTelemetryAdapter {
  return new OtlpTelemetryAdapter(config);
}

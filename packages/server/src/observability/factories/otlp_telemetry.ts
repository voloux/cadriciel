import { OtlpTelemetryAdapter } from "../adapters/otlp_telemetry_adapter.js";

import type { OtlpTelemetryConfig } from "../types/otlp_telemetry_config.js";

export function otlpTelemetry(config: OtlpTelemetryConfig): OtlpTelemetryAdapter {
  return new OtlpTelemetryAdapter(config);
}

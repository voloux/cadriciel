import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { TelemetryPort } from "./telemetry_port.js";

export interface BoundaryInstrumentorOptions {
  readonly telemetry: TelemetryPort;
  readonly ambientContext: AmbientContextStore;
  readonly clock: ClockPort;
  readonly allowedTenantTiers?: readonly string[] | ReadonlySet<string>;
  readonly onTelemetryError?: (error: unknown) => void;
}

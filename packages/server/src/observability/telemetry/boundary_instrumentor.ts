import { TraceContextPropagator } from "../../execution-context/index.js";
import { isPlatformFault } from "../../result-pipeline/index.js";
import { SchemaRedactor } from "../redaction/schema_redactor.js";

import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { Result } from "../../result-pipeline/index.js";
import type { TelemetryPort } from "../types/telemetry_port.js";

export class BoundaryInstrumentor {
  readonly #telemetry: TelemetryPort;
  readonly #ambientContext: AmbientContextStore;
  readonly #clock: ClockPort;

  constructor(options: {
    readonly telemetry: TelemetryPort;
    readonly ambientContext: AmbientContextStore;
    readonly clock: ClockPort;
  }) {
    this.#telemetry = options.telemetry;
    this.#ambientContext = options.ambientContext;
    this.#clock = options.clock;
  }

  async traceResult<TValue, TError>(
    options: {
      readonly layer: string;
      readonly operation: string;
      readonly attributes?: Readonly<Record<string, string | number | boolean>>;
    },
    fn: () => Promise<Result<TValue, TError>> | Result<TValue, TError>,
  ): Promise<Result<TValue, TError>> {
    const startMs = this.#clock.monotonicMs();
    const spanId = TraceContextPropagator.generateSpanId();
    const frame = this.#ambientContext.getCurrent();
    const traceId = frame?.traceId ?? TraceContextPropagator.generateTraceId();
    const parentSpanId = frame?.spanId;
    const tenantTier = frame?.tenantTier ?? "standard";

    const execute = async (): Promise<Result<TValue, TError>> => {
      try {
        const result = await fn();
        const durationMs = Math.max(0, this.#clock.monotonicMs() - startMs);
        let faultClass: string | undefined;
        if (!result.ok) {
          faultClass = isPlatformFault(result.error) ? result.error.faultClass : "DomainConflict";
        }

        this.#telemetry.recordSpan({
          traceId,
          spanId,
          ...(parentSpanId === undefined ? {} : { parentSpanId }),
          name: `${options.layer}.${options.operation}`,
          layer: options.layer,
          operation: options.operation,
          startMonotonicMs: startMs,
          durationMs,
          status: result.ok ? "ok" : "error",
          ...(faultClass === undefined ? {} : { faultClass }),
          attributes: {
            layer: options.layer,
            operation: options.operation,
            tenantTier,
            ...options.attributes,
          },
        });

        const metricLabels: Record<string, string> = {
          layer: options.layer,
          operation: options.operation,
          tenantTier,
          ...(faultClass === undefined ? { status: "ok" } : { status: "error", faultClass }),
        };
        this.#telemetry.recordHistogram("platform.boundary.duration_ms", durationMs, metricLabels);
        if (!result.ok) {
          this.#telemetry.incrementCounter("platform.boundary.errors_total", 1, metricLabels);
        }
        return result;
      } catch (error) {
        const durationMs = Math.max(0, this.#clock.monotonicMs() - startMs);
        const rawMessage = error instanceof Error ? error.message : String(error);
        const rawStack = error instanceof Error ? error.stack : undefined;
        this.#telemetry.recordSpan({
          traceId,
          spanId,
          ...(parentSpanId === undefined ? {} : { parentSpanId }),
          name: `${options.layer}.${options.operation}`,
          layer: options.layer,
          operation: options.operation,
          startMonotonicMs: startMs,
          durationMs,
          status: "error",
          faultClass: "InternalFault",
          attributes: {
            layer: options.layer,
            operation: options.operation,
            tenantTier,
            ...options.attributes,
          },
          exceptionMessage: SchemaRedactor.redactFreeformString(rawMessage),
          ...(rawStack === undefined
            ? {}
            : { exceptionStack: SchemaRedactor.redactFreeformString(rawStack) }),
        });
        this.#telemetry.incrementCounter("platform.boundary.errors_total", 1, {
          layer: options.layer,
          operation: options.operation,
          tenantTier,
          status: "error",
          faultClass: "InternalFault",
        });
        throw error;
      }
    };

    return this.#ambientContext.withSpan(spanId, execute);
  }
}

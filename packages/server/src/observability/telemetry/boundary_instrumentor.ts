import { TraceContextPropagator } from "../../execution-context/index.js";
import { isPlatformFault } from "../../result-pipeline/index.js";
import { SchemaRedactor } from "../redaction/schema_redactor.js";

import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { Result } from "../../result-pipeline/index.js";
import type { BoundaryInstrumentorOptions } from "../types/boundary_instrumentor_options.js";
import type { TelemetryPort } from "../types/telemetry_port.js";

export class BoundaryInstrumentor {
  static readonly #DEFAULT_ALLOWED_TENANT_TIERS: readonly string[] = [
    "free",
    "starter",
    "standard",
    "growth",
    "pro",
    "business",
    "enterprise",
    "internal",
  ];

  readonly #telemetry: TelemetryPort;
  readonly #ambientContext: AmbientContextStore;
  readonly #clock: ClockPort;
  readonly #allowedTenantTiers: ReadonlyMap<string, string>;
  readonly #onTelemetryError?: (error: unknown) => void;

  constructor(options: BoundaryInstrumentorOptions) {
    this.#telemetry = options.telemetry;
    this.#ambientContext = options.ambientContext;
    this.#clock = options.clock;
    const tiers = new Map<string, string>();
    const sourceTiers =
      options.allowedTenantTiers ?? BoundaryInstrumentor.#DEFAULT_ALLOWED_TENANT_TIERS;
    for (const tier of sourceTiers) {
      const trimmed = tier.trim();
      if (trimmed.length > 0) {
        tiers.set(trimmed.toLowerCase(), trimmed);
      }
    }
    this.#allowedTenantTiers = tiers;
    if (options.onTelemetryError !== undefined) {
      this.#onTelemetryError = options.onTelemetryError;
    }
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
    const tenantTier = this.#normalizeTenantTier(frame?.tenantTier);
    const spanAttributes = BoundaryInstrumentor.#buildSpanAttributes(
      options.layer,
      options.operation,
      tenantTier,
      options.attributes,
    );

    const execute = async (): Promise<Result<TValue, TError>> => {
      try {
        const result = await fn();
        const durationMs = Math.max(0, this.#clock.monotonicMs() - startMs);
        let faultClass: string | undefined;
        if (!result.ok) {
          faultClass = isPlatformFault(result.error) ? result.error.faultClass : "DomainConflict";
        }

        const metricLabels: Record<string, string> = {
          layer: options.layer,
          operation: options.operation,
          tenantTier,
          ...(faultClass === undefined ? { status: "ok" } : { status: "error", faultClass }),
        };

        this.#safeTelemetry(() => {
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
            attributes: spanAttributes,
          });
        });
        this.#safeTelemetry(() => {
          this.#telemetry.recordHistogram(
            "platform.boundary.duration_ms",
            durationMs,
            metricLabels,
          );
        });
        if (!result.ok) {
          this.#safeTelemetry(() => {
            this.#telemetry.incrementCounter("platform.boundary.errors_total", 1, metricLabels);
          });
        }
        return result;
      } catch (error) {
        const durationMs = Math.max(0, this.#clock.monotonicMs() - startMs);
        const rawMessage = error instanceof Error ? error.message : String(error);
        const rawStack = error instanceof Error ? error.stack : undefined;
        const metricLabels: Record<string, string> = {
          layer: options.layer,
          operation: options.operation,
          tenantTier,
          status: "error",
          faultClass: "InternalFault",
        };

        this.#safeTelemetry(() => {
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
            attributes: spanAttributes,
            exceptionMessage: SchemaRedactor.redactFreeformString(rawMessage),
            ...(rawStack === undefined
              ? {}
              : { exceptionStack: SchemaRedactor.redactFreeformString(rawStack) }),
          });
        });
        this.#safeTelemetry(() => {
          this.#telemetry.recordHistogram(
            "platform.boundary.duration_ms",
            durationMs,
            metricLabels,
          );
        });
        this.#safeTelemetry(() => {
          this.#telemetry.incrementCounter("platform.boundary.errors_total", 1, metricLabels);
        });
        throw error;
      }
    };

    return this.#ambientContext.withSpan(spanId, execute);
  }

  #normalizeTenantTier(rawTier: string | undefined): string {
    const candidate = (rawTier ?? "standard").trim().toLowerCase();
    return this.#allowedTenantTiers.get(candidate) ?? "other";
  }

  #safeTelemetry(action: () => void): void {
    try {
      action();
    } catch (telemetryError) {
      if (this.#onTelemetryError !== undefined) {
        try {
          this.#onTelemetryError(telemetryError);
        } catch {
          // Never allow telemetry error callback to disrupt business execution.
        }
      }
    }
  }

  static #buildSpanAttributes(
    layer: string,
    operation: string,
    tenantTier: string,
    extra: Readonly<Record<string, string | number | boolean>> | undefined,
  ): Record<string, string | number | boolean> {
    const attributes: Record<string, string | number | boolean> = {};
    if (extra !== undefined) {
      const redacted = SchemaRedactor.redactBySchema(extra);
      if (typeof redacted === "object" && redacted !== null && !Array.isArray(redacted)) {
        for (const [key, value] of Object.entries(redacted)) {
          if (
            typeof value === "string" ||
            typeof value === "number" ||
            typeof value === "boolean"
          ) {
            Object.defineProperty(attributes, key, {
              value,
              enumerable: true,
              writable: true,
              configurable: true,
            });
          }
        }
      }
    }
    attributes["layer"] = layer;
    attributes["operation"] = operation;
    attributes["tenantTier"] = tenantTier;
    return attributes;
  }
}

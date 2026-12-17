import { randomBytes } from "node:crypto";
import { performance } from "node:perf_hooks";

import type { ExecutionContextFrame } from "../types/execution_context_frame.js";
import type { TraceHeaders } from "../types/trace_headers.js";

export class TraceContextPropagator {
  static readonly #TRACEPARENT_PATTERN = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;

  static serialize(frame: ExecutionContextFrame, nowMonotonicMs = performance.now()): TraceHeaders {
    const remainingMs = Math.max(1, Math.floor(frame.deadlineAtMonotonicMs - nowMonotonicMs));
    return {
      traceparent: `00-${frame.traceId}-${frame.spanId}-01`,
      "x-correlation-id": frame.correlationId,
      ...(frame.tenantId === null ? {} : { "x-tenant-id": frame.tenantId }),
      "x-deadline-ms": String(remainingMs),
      "grpc-timeout": `${remainingMs}m`,
    };
  }

  static parseInbound(
    headers: Readonly<Record<string, string | undefined>>,
    defaultTimeoutMs = 30_000,
  ): {
    readonly traceId: string;
    readonly parentSpanId?: string;
    readonly spanId: string;
    readonly correlationId: string;
    readonly tenantId: string | null;
    readonly timeoutMs: number;
  } {
    const normalized = TraceContextPropagator.#normalizeHeaders(headers);
    const traceparent = normalized["traceparent"];
    let traceId = randomBytes(16).toString("hex");
    let parentSpanId: string | undefined;
    if (traceparent !== undefined) {
      const match = TraceContextPropagator.#TRACEPARENT_PATTERN.exec(traceparent.trim());
      if (match?.[1] !== undefined && match[2] !== undefined) {
        traceId = match[1].toLowerCase();
        parentSpanId = match[2].toLowerCase();
      }
    }
    const spanId = randomBytes(8).toString("hex");
    const correlationId = normalized["x-correlation-id"] ?? randomBytes(16).toString("hex");
    const tenantId = normalized["x-tenant-id"] ?? null;
    const clientTimeoutMs = TraceContextPropagator.#parseTimeoutMs(
      normalized["grpc-timeout"],
      normalized["x-deadline-ms"],
    );
    const timeoutMs =
      clientTimeoutMs === undefined
        ? defaultTimeoutMs
        : Math.max(1, Math.min(defaultTimeoutMs, clientTimeoutMs));

    return {
      traceId,
      ...(parentSpanId === undefined ? {} : { parentSpanId }),
      spanId,
      correlationId,
      tenantId,
      timeoutMs,
    };
  }

  static generateSpanId(): string {
    return randomBytes(8).toString("hex");
  }

  static generateTraceId(): string {
    return randomBytes(16).toString("hex");
  }

  static #normalizeHeaders(
    headers: Readonly<Record<string, string | undefined>>,
  ): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      if (value !== undefined) {
        result[key.toLowerCase()] = value;
      }
    }
    return result;
  }

  static #parseTimeoutMs(
    grpcTimeout: string | undefined,
    deadlineMsHeader: string | undefined,
  ): number | undefined {
    if (grpcTimeout !== undefined) {
      const match = /^(\d+)([HMSmun])$/.exec(grpcTimeout.trim());
      if (match?.[1] !== undefined && match[2] !== undefined) {
        const numeric = Number.parseInt(match[1], 10);
        switch (match[2]) {
          case "H": {
            return numeric * 3_600_000;
          }
          case "M": {
            return numeric * 60_000;
          }
          case "S": {
            return numeric * 1000;
          }
          case "m": {
            return numeric;
          }
          case "u": {
            return Math.max(1, Math.floor(numeric / 1000));
          }
          case "n": {
            return Math.max(1, Math.floor(numeric / 1_000_000));
          }
          default: {
            break;
          }
        }
      }
    }
    if (deadlineMsHeader !== undefined) {
      const parsed = Number.parseInt(deadlineMsHeader.trim(), 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
    return undefined;
  }
}

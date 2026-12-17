import { randomBytes } from "node:crypto";
import { performance } from "node:perf_hooks";

import type { ExecutionContextFrame } from "../types/execution_context_frame.js";
import type { ParseInboundTraceOptions } from "../types/parse_inbound_trace_options.js";
import type { ParsedInboundTrace } from "../types/parsed_inbound_trace.js";
import type { SerializeTraceOptions } from "../types/serialize_trace_options.js";
import type { TraceHeaders } from "../types/trace_headers.js";

export class TraceContextPropagator {
  static readonly #STRICT_TRACEPARENT_PREFIX =
    /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})(?:-.*)?$/;
  static readonly #LENIENT_TRACEPARENT_PREFIX =
    /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})(?:-.*)?$/i;
  static readonly #TRACE_FLAGS_PATTERN = /^[0-9a-f]{2}$/i;
  static readonly #GRPC_TIMEOUT_PATTERN = /^(\d{1,8})([HMSmun])$/;
  static readonly #DEADLINE_MS_PATTERN = /^\d+$/;
  static readonly #ZERO_TRACE_ID = "00000000000000000000000000000000";
  static readonly #ZERO_SPAN_ID = "0000000000000000";
  static readonly #MAX_HEADER_ID_LENGTH = 256;
  static readonly #MAX_GRPC_TIMEOUT_VALUE = 99_999_999;

  static serialize(
    frame: ExecutionContextFrame,
    nowMonotonicMsOrOptions?: number | SerializeTraceOptions,
  ): TraceHeaders {
    let nowMonotonicMs: number;
    let emitExpiredAsZero: boolean;
    if (typeof nowMonotonicMsOrOptions === "number") {
      nowMonotonicMs = nowMonotonicMsOrOptions;
      emitExpiredAsZero = false;
    } else {
      nowMonotonicMs =
        nowMonotonicMsOrOptions?.nowMonotonicMs ??
        nowMonotonicMsOrOptions?.clock?.monotonicMs() ??
        performance.now();
      emitExpiredAsZero = nowMonotonicMsOrOptions?.emitExpiredAsZero ?? false;
    }

    const rawRemainingMs = Math.floor(frame.deadlineAtMonotonicMs - nowMonotonicMs);
    const remainingMs = emitExpiredAsZero
      ? Math.max(0, rawRemainingMs)
      : Math.max(1, rawRemainingMs);

    const traceFlags =
      frame.traceFlags !== undefined &&
      TraceContextPropagator.#TRACE_FLAGS_PATTERN.test(frame.traceFlags)
        ? frame.traceFlags.toLowerCase()
        : "01";

    const tracestate = TraceContextPropagator.#sanitizeHeaderValue(frame.tracestate);
    const baggage = TraceContextPropagator.#serializeBaggage(frame.baggage);
    const tenantId =
      frame.tenantId === null
        ? undefined
        : TraceContextPropagator.#sanitizeIdentifier(frame.tenantId);

    const grpcTimeout =
      remainingMs <= TraceContextPropagator.#MAX_GRPC_TIMEOUT_VALUE
        ? `${remainingMs}m`
        : `${Math.min(TraceContextPropagator.#MAX_GRPC_TIMEOUT_VALUE, Math.floor(remainingMs / 1000))}S`;

    return {
      traceparent: `00-${frame.traceId}-${frame.spanId}-${traceFlags}`,
      ...(tracestate === undefined ? {} : { tracestate }),
      ...(baggage === undefined ? {} : { baggage }),
      "x-correlation-id": frame.correlationId,
      ...(tenantId === undefined ? {} : { "x-tenant-id": tenantId }),
      "x-deadline-ms": String(remainingMs),
      "grpc-timeout": grpcTimeout,
    };
  }

  static parseInbound(
    headers: Readonly<Record<string, string | readonly string[] | undefined>>,
    defaultTimeoutMsOrOptions?: number | ParseInboundTraceOptions,
  ): ParsedInboundTrace {
    let defaultTimeoutMs: number;
    let trustTenantHeader: boolean;
    let strictW3cHex: boolean;
    if (typeof defaultTimeoutMsOrOptions === "number") {
      defaultTimeoutMs = defaultTimeoutMsOrOptions;
      trustTenantHeader = true;
      strictW3cHex = true;
    } else {
      defaultTimeoutMs = defaultTimeoutMsOrOptions?.defaultTimeoutMs ?? 30_000;
      trustTenantHeader = defaultTimeoutMsOrOptions?.trustTenantHeader ?? true;
      strictW3cHex = defaultTimeoutMsOrOptions?.strictW3cHex ?? true;
    }

    if (!Number.isFinite(defaultTimeoutMs) || defaultTimeoutMs <= 0) {
      throw new RangeError("defaultTimeoutMs must be a finite positive number.");
    }

    const normalized = TraceContextPropagator.#normalizeHeaders(headers);
    const parsedTraceparent = TraceContextPropagator.#parseTraceparent(
      normalized["traceparent"],
      strictW3cHex,
    );

    const traceId = parsedTraceparent?.traceId ?? TraceContextPropagator.generateTraceId();
    const parentSpanId = parsedTraceparent?.parentSpanId;
    const traceFlags = parsedTraceparent?.traceFlags ?? "01";
    const tracestate =
      parsedTraceparent === undefined
        ? undefined
        : TraceContextPropagator.#sanitizeHeaderValue(normalized["tracestate"]);
    const baggage = TraceContextPropagator.#parseBaggage(normalized["baggage"]);

    const spanId = TraceContextPropagator.generateSpanId();
    const correlationId =
      TraceContextPropagator.#sanitizeIdentifier(normalized["x-correlation-id"]) ??
      randomBytes(16).toString("hex");
    const tenantId = trustTenantHeader
      ? (TraceContextPropagator.#sanitizeIdentifier(normalized["x-tenant-id"]) ?? null)
      : null;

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
      traceFlags,
      ...(tracestate === undefined ? {} : { tracestate }),
      ...(baggage === undefined ? {} : { baggage }),
      correlationId,
      tenantId,
      timeoutMs,
    };
  }

  static generateSpanId(): string {
    let id = randomBytes(8).toString("hex");
    while (id === TraceContextPropagator.#ZERO_SPAN_ID) {
      id = randomBytes(8).toString("hex");
    }
    return id;
  }

  static generateTraceId(): string {
    let id = randomBytes(16).toString("hex");
    while (id === TraceContextPropagator.#ZERO_TRACE_ID) {
      id = randomBytes(16).toString("hex");
    }
    return id;
  }

  static #parseTraceparent(
    raw: string | undefined,
    strictW3cHex: boolean,
  ):
    | { readonly traceId: string; readonly parentSpanId: string; readonly traceFlags: string }
    | undefined {
    if (raw === undefined || TraceContextPropagator.#hasControlChars(raw)) {
      return undefined;
    }
    const trimmed = raw.trim();
    const pattern = strictW3cHex
      ? TraceContextPropagator.#STRICT_TRACEPARENT_PREFIX
      : TraceContextPropagator.#LENIENT_TRACEPARENT_PREFIX;
    const match = pattern.exec(trimmed);
    const version = match?.[1]?.toLowerCase();
    const traceId = match?.[2]?.toLowerCase();
    const parentSpanId = match?.[3]?.toLowerCase();
    const traceFlags = match?.[4]?.toLowerCase();
    if (
      version === undefined ||
      traceId === undefined ||
      parentSpanId === undefined ||
      traceFlags === undefined
    ) {
      return undefined;
    }
    if (version === "ff") {
      return undefined;
    }
    if (version === "00" && trimmed.length !== 55) {
      return undefined;
    }
    if (
      traceId === TraceContextPropagator.#ZERO_TRACE_ID ||
      parentSpanId === TraceContextPropagator.#ZERO_SPAN_ID
    ) {
      return undefined;
    }
    return { traceId, parentSpanId, traceFlags };
  }

  static #normalizeHeaders(
    headers: Readonly<Record<string, string | readonly string[] | undefined>>,
  ): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      if (value === undefined) {
        continue;
      }
      const lowerKey = key.toLowerCase();
      if (typeof value === "string") {
        result[lowerKey] = value;
      } else if (value.length > 0) {
        if (lowerKey === "tracestate" || lowerKey === "baggage" || lowerKey === "traceparent") {
          result[lowerKey] = value.join(",");
        } else {
          const first = value[0];
          if (first !== undefined) {
            result[lowerKey] = first;
          }
        }
      }
    }
    return result;
  }

  static #hasControlChars(value: string): boolean {
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      if (code <= 31 || code === 127) {
        return true;
      }
    }
    return false;
  }

  static #sanitizeIdentifier(raw: string | undefined): string | undefined {
    if (raw === undefined || TraceContextPropagator.#hasControlChars(raw)) {
      return undefined;
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0 || trimmed.length > TraceContextPropagator.#MAX_HEADER_ID_LENGTH) {
      return undefined;
    }
    return trimmed;
  }

  static #sanitizeHeaderValue(raw: string | undefined): string | undefined {
    if (raw === undefined || TraceContextPropagator.#hasControlChars(raw)) {
      return undefined;
    }
    const trimmed = raw.trim();
    return trimmed.length === 0 ? undefined : trimmed;
  }

  static #parseBaggage(raw: string | undefined): ReadonlyMap<string, string> | undefined {
    if (raw === undefined || TraceContextPropagator.#hasControlChars(raw)) {
      return undefined;
    }
    const map = new Map<string, string>();
    for (const member of raw.split(",")) {
      const trimmedMember = member.trim();
      if (trimmedMember.length === 0) {
        continue;
      }
      const semiIndex = trimmedMember.indexOf(";");
      const pair = semiIndex === -1 ? trimmedMember : trimmedMember.slice(0, semiIndex);
      const eqIndex = pair.indexOf("=");
      if (eqIndex <= 0) {
        continue;
      }
      const rawKey = pair.slice(0, eqIndex).trim();
      const rawVal = pair.slice(eqIndex + 1).trim();
      if (rawKey.length === 0) {
        continue;
      }
      try {
        const key = decodeURIComponent(rawKey);
        const val = decodeURIComponent(rawVal);
        if (
          key.length > 0 &&
          !TraceContextPropagator.#hasControlChars(key) &&
          !TraceContextPropagator.#hasControlChars(val)
        ) {
          map.set(key, val);
        }
      } catch {
        continue;
      }
    }
    return map.size > 0 ? map : undefined;
  }

  static #serializeBaggage(baggage: ReadonlyMap<string, string> | undefined): string | undefined {
    if (baggage === undefined || baggage.size === 0) {
      return undefined;
    }
    const parts: string[] = [];
    for (const [key, value] of baggage.entries()) {
      if (
        key.length === 0 ||
        TraceContextPropagator.#hasControlChars(key) ||
        TraceContextPropagator.#hasControlChars(value)
      ) {
        continue;
      }
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
    }
    return parts.length > 0 ? parts.join(",") : undefined;
  }

  static #parseTimeoutMs(
    grpcTimeout: string | undefined,
    deadlineMsHeader: string | undefined,
  ): number | undefined {
    if (grpcTimeout !== undefined && !TraceContextPropagator.#hasControlChars(grpcTimeout)) {
      const match = TraceContextPropagator.#GRPC_TIMEOUT_PATTERN.exec(grpcTimeout.trim());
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
    if (
      deadlineMsHeader !== undefined &&
      !TraceContextPropagator.#hasControlChars(deadlineMsHeader)
    ) {
      const trimmed = deadlineMsHeader.trim();
      if (TraceContextPropagator.#DEADLINE_MS_PATTERN.test(trimmed)) {
        const parsed = Number.parseInt(trimmed, 10);
        if (Number.isSafeInteger(parsed) && parsed > 0) {
          return parsed;
        }
      }
    }
    return undefined;
  }
}

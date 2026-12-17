import { SystemClock } from "../../domain/index.js";
import { defaultAmbientContext, TraceContextPropagator } from "../../execution-context/index.js";
import { err } from "../../result-pipeline/index.js";
import { RpcClientError } from "../runtime/errors/rpc_client_error.js";
import { WebFetchRpcTransport } from "../runtime/transport/web_fetch_rpc_transport.js";

import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore, ExecutionContextFrame } from "../../execution-context/index.js";
import type { ResiliencePipeline } from "../../service/index.js";
import type { RpcCallOptions } from "../runtime/types/rpc_call_options.js";
import type { RpcError } from "../runtime/types/rpc_error.js";
import type { RpcResult } from "../runtime/types/rpc_result.js";
import type { RpcTransport } from "../runtime/types/rpc_transport.js";

export function platformRpcTransport(options: {
  readonly baseUrl: string;
  readonly ambientContext?: AmbientContextStore;
  readonly clock?: ClockPort;
  readonly resilience?: ResiliencePipeline;
  readonly circuitBreakerKey?: string;
  readonly bulkheadKey?: string;
  readonly workloadTokenProvider?: () => Promise<string> | string;
  readonly fetchImpl?: typeof globalThis.fetch;
  readonly defaultTimeoutMs?: number;
  readonly maxBackoffMs?: number;
  readonly encoding?: "json" | "cbor";
}): RpcTransport {
  const ambientContext = options.ambientContext ?? defaultAmbientContext;
  const clock = options.clock ?? new SystemClock();
  const inner = new WebFetchRpcTransport({
    baseUrl: options.baseUrl,
    ...(options.defaultTimeoutMs === undefined
      ? {}
      : { defaultTimeoutMs: options.defaultTimeoutMs }),
    ...(options.maxBackoffMs === undefined ? {} : { maxBackoffMs: options.maxBackoffMs }),
    ...(options.encoding === undefined ? {} : { encoding: options.encoding }),
    ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
  });

  const deadlineExceededError: RpcError = Object.freeze({
    code: "DEADLINE_EXCEEDED",
    faultClass: "TransientInfrastructureFault",
    message: "Ambient request deadline has already expired.",
    statusCode: 504,
    retryable: false,
  });

  const computeEffectiveDeadline = (
    frame: ExecutionContextFrame | undefined,
    requestedTimeoutMs: number | undefined,
  ): { readonly expired: true } | { readonly expired: false; readonly timeoutMs?: number } => {
    if (frame === undefined) {
      return requestedTimeoutMs === undefined
        ? { expired: false }
        : { expired: false, timeoutMs: requestedTimeoutMs };
    }
    if (frame.deadlineSignal.aborted) {
      return { expired: true };
    }
    const remainingMs = Math.floor(frame.deadlineAtMonotonicMs - clock.monotonicMs());
    if (remainingMs <= 0) {
      return { expired: true };
    }
    const timeoutMs =
      requestedTimeoutMs === undefined ? remainingMs : Math.min(requestedTimeoutMs, remainingMs);
    return { expired: false, timeoutMs };
  };

  const buildPropagatedHeaders = async (
    frame: ExecutionContextFrame | undefined,
    requestHeaders: Readonly<Record<string, string>>,
    optionHeaders: Readonly<Record<string, string>> | undefined,
  ): Promise<Record<string, string>> => {
    const propagatedHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(requestHeaders)) {
      propagatedHeaders[key.toLowerCase()] = value;
    }
    if (frame !== undefined) {
      const traceHeaders = TraceContextPropagator.serialize(frame);
      for (const [key, val] of Object.entries(traceHeaders)) {
        if (typeof val === "string") {
          propagatedHeaders[key.toLowerCase()] = val;
        }
      }
    }
    const hasAuthHeader =
      Object.keys(propagatedHeaders).some((key) => key.toLowerCase() === "authorization") ||
      (optionHeaders !== undefined &&
        Object.keys(optionHeaders).some((key) => key.toLowerCase() === "authorization"));
    if (options.workloadTokenProvider !== undefined && !hasAuthHeader) {
      const token = await options.workloadTokenProvider();
      propagatedHeaders["authorization"] = `Bearer ${token}`;
    }
    return propagatedHeaders;
  };

  return {
    send: async (request): Promise<RpcResult<unknown>> => {
      const frame = ambientContext.getCurrent();
      const deadline = computeEffectiveDeadline(frame, request.options?.timeoutMs);
      if (deadline.expired) {
        return err(deadlineExceededError);
      }

      const propagatedHeaders = await buildPropagatedHeaders(
        frame,
        request.headers,
        request.options?.headers,
      );
      const baseSignals = [request.options?.signal, frame?.deadlineSignal].filter(
        (sig): sig is AbortSignal => sig !== undefined,
      );
      const effectiveSignal =
        baseSignals.length <= 1 ? baseSignals[0] : AbortSignal.any(baseSignals);
      const effectiveTimeoutMs = deadline.timeoutMs;

      const nextOptions: RpcCallOptions = {
        ...request.options,
        ...(effectiveSignal === undefined ? {} : { signal: effectiveSignal }),
        ...(effectiveTimeoutMs === undefined ? {} : { timeoutMs: effectiveTimeoutMs }),
      };

      if (options.resilience === undefined) {
        return inner.send({ ...request, headers: propagatedHeaders, options: nextOptions });
      }

      const resilient = await options.resilience.execute(
        {
          ...(effectiveTimeoutMs === undefined ? {} : { timeoutMs: effectiveTimeoutMs }),
          idempotent: request.idempotencyRequired || request.method.toUpperCase() === "GET",
          ...(request.options?.maxRetries === undefined
            ? {}
            : { maxRetries: request.options.maxRetries }),
          ...(request.options?.signal === undefined ? {} : { signal: request.options.signal }),
          ...(options.circuitBreakerKey === undefined
            ? {}
            : { circuitBreakerKey: options.circuitBreakerKey }),
          ...(options.bulkheadKey === undefined ? {} : { bulkheadKey: options.bulkheadKey }),
        },
        async (resilienceSignal) => {
          const attemptSignals = [
            request.options?.signal,
            frame?.deadlineSignal,
            resilienceSignal,
          ].filter((sig): sig is AbortSignal => sig !== undefined);
          const attemptSignal =
            attemptSignals.length <= 1 ? attemptSignals[0] : AbortSignal.any(attemptSignals);
          const res = await inner.send({
            ...request,
            headers: propagatedHeaders,
            options: {
              ...nextOptions,
              maxRetries: 0,
              ...(attemptSignal === undefined ? {} : { signal: attemptSignal }),
            },
          });
          if (!res.ok) {
            return err({
              code: res.error.code,
              faultClass: res.error.faultClass,
              message: res.error.message,
              retryable: res.error.retryable,
              ...(res.error.retryAfterMs === undefined
                ? {}
                : { retryAfterMs: res.error.retryAfterMs }),
              ...(res.error.correlationId === undefined
                ? {}
                : { correlationId: res.error.correlationId }),
              ...(res.error.fieldErrors === undefined
                ? {}
                : { fieldErrors: res.error.fieldErrors }),
              details: { statusCode: res.error.statusCode },
            });
          }
          return res;
        },
      );

      if (!resilient.ok) {
        const fault = resilient.error;
        const preservedStatus = fault.details?.["statusCode"];
        let statusCode: number;
        if (typeof preservedStatus === "number" && Number.isFinite(preservedStatus)) {
          statusCode = preservedStatus;
        } else if (fault.code === "DEADLINE_EXCEEDED" || fault.code === "OUTBOUND_TIMEOUT") {
          statusCode = 504;
        } else if (fault.code === "OPERATION_ABORTED" || fault.code === "RPC_ABORTED") {
          statusCode = 499;
        } else if (fault.faultClass === "ValidationFault") {
          statusCode = 400;
        } else if (fault.faultClass === "AuthorizationFault") {
          statusCode = 403;
        } else if (fault.faultClass === "DomainConflict") {
          statusCode = 409;
        } else if (fault.faultClass === "TransientInfrastructureFault") {
          statusCode = 503;
        } else {
          statusCode = 500;
        }
        const retryable =
          fault.code === "DEADLINE_EXCEEDED" ||
          fault.code === "OPERATION_ABORTED" ||
          fault.code === "RPC_ABORTED"
            ? false
            : fault.retryable;
        return err({
          code: fault.code,
          faultClass: fault.faultClass,
          message: fault.message,
          statusCode,
          retryable,
          ...(fault.retryAfterMs === undefined ? {} : { retryAfterMs: fault.retryAfterMs }),
          ...(fault.correlationId === undefined ? {} : { correlationId: fault.correlationId }),
          ...(fault.fieldErrors === undefined ? {} : { fieldErrors: fault.fieldErrors }),
        });
      }
      return resilient;
    },
    stream: (request): AsyncIterable<unknown> => {
      // Capture ambient execution frame synchronously at stream invocation time.
      const frame = ambientContext.getCurrent();
      return (async function* (): AsyncIterable<unknown> {
        const deadline = computeEffectiveDeadline(frame, request.options?.timeoutMs);
        if (deadline.expired) {
          throw new RpcClientError(deadlineExceededError);
        }

        const propagatedHeaders = await buildPropagatedHeaders(
          frame,
          request.headers,
          request.options?.headers,
        );
        const streamSignals = [request.options?.signal, frame?.deadlineSignal].filter(
          (sig): sig is AbortSignal => sig !== undefined,
        );
        const effectiveSignal =
          streamSignals.length <= 1 ? streamSignals[0] : AbortSignal.any(streamSignals);
        const effectiveTimeoutMs = deadline.timeoutMs;
        const nextOptions: RpcCallOptions = {
          ...request.options,
          ...(effectiveSignal === undefined ? {} : { signal: effectiveSignal }),
          ...(effectiveTimeoutMs === undefined ? {} : { timeoutMs: effectiveTimeoutMs }),
        };

        yield* inner.stream({ ...request, headers: propagatedHeaders, options: nextOptions });
      })();
    },
  };
}

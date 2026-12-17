import { defaultAmbientContext, TraceContextPropagator } from "../../execution-context/index.js";
import { err } from "../../result-pipeline/index.js";
import { WebFetchRpcTransport } from "../runtime/transport/web_fetch_rpc_transport.js";

import type { AmbientContextStore } from "../../execution-context/index.js";
import type { ResiliencePipeline } from "../../service/index.js";
import type { RpcCallOptions } from "../runtime/types/rpc_call_options.js";
import type { RpcResult } from "../runtime/types/rpc_result.js";
import type { RpcTransport } from "../runtime/types/rpc_transport.js";

export function platformRpcTransport(options: {
  readonly baseUrl: string;
  readonly ambientContext?: AmbientContextStore;
  readonly resilience?: ResiliencePipeline;
  readonly circuitBreakerKey?: string;
  readonly bulkheadKey?: string;
  readonly workloadTokenProvider?: () => Promise<string> | string;
  readonly fetchImpl?: typeof globalThis.fetch;
}): RpcTransport {
  const ambientContext = options.ambientContext ?? defaultAmbientContext;
  const inner = new WebFetchRpcTransport({
    baseUrl: options.baseUrl,
    ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
  });

  return {
    send: async (request): Promise<RpcResult<unknown>> => {
      const frame = ambientContext.getCurrent();
      const propagatedHeaders: Record<string, string> = { ...request.headers };
      let effectiveSignal = request.options?.signal;
      let effectiveTimeoutMs = request.options?.timeoutMs;

      if (frame !== undefined) {
        const traceHeaders = TraceContextPropagator.serialize(frame);
        for (const [key, val] of Object.entries(traceHeaders)) {
          if (typeof val === "string") {
            propagatedHeaders[key] = val;
          }
        }
        effectiveSignal ??= frame.deadlineSignal;
        const remainingMs = Math.max(
          1,
          Math.floor(frame.deadlineAtMonotonicMs - performance.now()),
        );
        effectiveTimeoutMs =
          effectiveTimeoutMs === undefined
            ? remainingMs
            : Math.min(effectiveTimeoutMs, remainingMs);
      }

      if (
        options.workloadTokenProvider !== undefined &&
        propagatedHeaders["authorization"] === undefined
      ) {
        const token = await options.workloadTokenProvider();
        propagatedHeaders["authorization"] = `Bearer ${token}`;
      }

      const nextOptions: RpcCallOptions = {
        ...request.options,
        ...(effectiveSignal === undefined ? {} : { signal: effectiveSignal }),
        ...(effectiveTimeoutMs === undefined ? {} : { timeoutMs: effectiveTimeoutMs }),
      };

      const executeCall = async (): Promise<RpcResult<unknown>> =>
        inner.send({ ...request, headers: propagatedHeaders, options: nextOptions });

      if (options.resilience === undefined) {
        return executeCall();
      }

      const resilient = await options.resilience.execute(
        {
          ...(effectiveTimeoutMs === undefined ? {} : { timeoutMs: effectiveTimeoutMs }),
          idempotent: request.idempotencyRequired || request.method.toUpperCase() === "GET",
          ...(options.circuitBreakerKey === undefined
            ? {}
            : { circuitBreakerKey: options.circuitBreakerKey }),
          ...(options.bulkheadKey === undefined ? {} : { bulkheadKey: options.bulkheadKey }),
        },
        async (signal) => {
          const res = await inner.send({
            ...request,
            headers: propagatedHeaders,
            options: { ...nextOptions, signal },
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
            });
          }
          return res;
        },
      );

      if (!resilient.ok) {
        return err({
          code: resilient.error.code,
          faultClass: resilient.error.faultClass,
          message: resilient.error.message,
          statusCode: resilient.error.faultClass === "TransientInfrastructureFault" ? 503 : 422,
          retryable: resilient.error.retryable,
          ...(resilient.error.retryAfterMs === undefined
            ? {}
            : { retryAfterMs: resilient.error.retryAfterMs }),
          ...(resilient.error.correlationId === undefined
            ? {}
            : { correlationId: resilient.error.correlationId }),
        });
      }
      return resilient;
    },
    stream: (request) => {
      const frame = ambientContext.getCurrent();
      const propagatedHeaders: Record<string, string> = { ...request.headers };
      if (frame !== undefined) {
        const traceHeaders = TraceContextPropagator.serialize(frame);
        for (const [key, val] of Object.entries(traceHeaders)) {
          if (typeof val === "string") {
            propagatedHeaders[key] = val;
          }
        }
      }
      return inner.stream({ ...request, headers: propagatedHeaders });
    },
  };
}

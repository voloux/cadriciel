import { err, ok } from "../../../result-pipeline/index.js";

import type { FaultClass } from "../../../result-pipeline/index.js";
import type { RpcCallOptions } from "../types/rpc_call_options.js";
import type { RpcError } from "../types/rpc_error.js";
import type { RpcResult } from "../types/rpc_result.js";
import type { RpcTransport } from "../types/rpc_transport.js";

export class WebFetchRpcTransport implements RpcTransport {
  readonly #baseUrl: string;
  readonly #defaultTimeoutMs: number;
  readonly #fetchImpl: typeof globalThis.fetch;

  constructor(options: {
    readonly baseUrl: string;
    readonly defaultTimeoutMs?: number;
    readonly fetchImpl?: typeof globalThis.fetch;
  }) {
    this.#baseUrl = options.baseUrl.replace(/\/$/, "");
    this.#defaultTimeoutMs = options.defaultTimeoutMs ?? 10_000;
    this.#fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  async send(request: {
    readonly protocol: "http" | "ws" | "sse" | "grpc" | "event";
    readonly method: string;
    readonly path: string;
    readonly params: unknown;
    readonly headers: Readonly<Record<string, string>>;
    readonly idempotencyRequired: boolean;
    readonly options?: RpcCallOptions;
  }): Promise<RpcResult<unknown>> {
    const idempotencyKey =
      request.options?.idempotencyKey ??
      (request.idempotencyRequired ? globalThis.crypto.randomUUID() : undefined);
    const maxRetries =
      request.options?.maxRetries ??
      (request.idempotencyRequired || request.method === "GET" ? 2 : 0);

    return this.#sendWithRetry(request, idempotencyKey, maxRetries, 0);
  }

  async *stream(request: {
    readonly protocol: "ws" | "sse";
    readonly path: string;
    readonly params: unknown;
    readonly headers: Readonly<Record<string, string>>;
    readonly options?: RpcCallOptions;
  }): AsyncIterable<unknown> {
    const built = WebFetchRpcTransport.#buildUrlAndBody(
      this.#baseUrl,
      "GET",
      request.path,
      request.params,
    );
    const response = await this.#fetchImpl(built.url, {
      method: "GET",
      headers: { ...request.headers, accept: "text/event-stream" },
      ...(request.options?.signal === undefined ? {} : { signal: request.options.signal }),
    });
    if (!response.ok || response.body === null) {
      return;
    }
    const text = await response.text();
    for (const block of text.split("\n\n")) {
      const dataLine = block.split("\n").find((line) => line.startsWith("data:"));
      if (dataLine !== undefined) {
        const rawJson = dataLine.slice(5).trim();
        if (rawJson.length > 0) {
          yield JSON.parse(rawJson);
        }
      }
    }
  }

  async #sendWithRetry(
    request: {
      readonly method: string;
      readonly path: string;
      readonly params: unknown;
      readonly headers: Readonly<Record<string, string>>;
      readonly options?: RpcCallOptions;
    },
    idempotencyKey: string | undefined,
    maxRetries: number,
    attempt: number,
  ): Promise<RpcResult<unknown>> {
    const built = WebFetchRpcTransport.#buildUrlAndBody(
      this.#baseUrl,
      request.method,
      request.path,
      request.params,
    );
    const timeoutMs = request.options?.timeoutMs ?? this.#defaultTimeoutMs;
    const timeoutController = new AbortController();
    const timer = setTimeout(() => {
      timeoutController.abort();
    }, timeoutMs);

    const callerSignal = request.options?.signal;
    const onCallerAbort = (): void => {
      timeoutController.abort();
    };
    if (callerSignal !== undefined) {
      if (callerSignal.aborted) {
        clearTimeout(timer);
        return err({
          code: "REQUEST_ABORTED",
          faultClass: "TransientInfrastructureFault",
          message: "RPC call was aborted by caller signal.",
          statusCode: 499,
          retryable: false,
        });
      }
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }

    try {
      const headers: Record<string, string> = {
        accept: "application/json",
        ...request.headers,
        ...request.options?.headers,
        ...(idempotencyKey === undefined ? {} : { "idempotency-key": idempotencyKey }),
        ...(built.body === undefined ? {} : { "content-type": "application/json" }),
      };

      const response = await this.#fetchImpl(built.url, {
        method: request.method,
        headers,
        ...(built.body === undefined ? {} : { body: built.body }),
        signal: timeoutController.signal,
      });

      const rawText = await response.text();
      const parsedBody: unknown = rawText.length > 0 ? JSON.parse(rawText) : undefined;
      if (response.ok) {
        return ok(parsedBody);
      }

      const rpcError = WebFetchRpcTransport.#parseRpcError(response.status, parsedBody);
      if (rpcError.retryable && attempt < maxRetries) {
        const delayMs = Math.max(
          10,
          Math.floor(Math.random() * (rpcError.retryAfterMs ?? 50 * 2 ** attempt)),
        );
        await new Promise<void>((resolve) => {
          setTimeout(resolve, delayMs);
        });
        return await this.#sendWithRetry(request, idempotencyKey, maxRetries, attempt + 1);
      }
      return err(rpcError);
    } catch {
      const networkError: RpcError = {
        code: timeoutController.signal.aborted ? "RPC_TIMEOUT" : "NETWORK_ERROR",
        faultClass: "TransientInfrastructureFault",
        message: timeoutController.signal.aborted
          ? `RPC request timed out after ${timeoutMs}ms.`
          : "Network error during RPC call.",
        statusCode: 503,
        retryable: true,
      };
      if (attempt < maxRetries) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 25 * 2 ** attempt);
        });
        return await this.#sendWithRetry(request, idempotencyKey, maxRetries, attempt + 1);
      }
      return err(networkError);
    } finally {
      clearTimeout(timer);
      if (callerSignal !== undefined) {
        callerSignal.removeEventListener("abort", onCallerAbort);
      }
    }
  }

  static #buildUrlAndBody(
    baseUrl: string,
    method: string,
    pathTemplate: string,
    params: unknown,
  ): { readonly url: string; readonly body?: string } {
    const paramObj: Record<string, unknown> =
      typeof params === "object" && params !== null && !Array.isArray(params) ? { ...params } : {};
    const consumedKeys = new Set<string>();
    const interpolatedPath = pathTemplate.replaceAll(/:([a-zA-Z0-9_]+)/g, (_match, key: string) => {
      consumedKeys.add(key);
      const val = paramObj[key];
      const str =
        typeof val === "string" || typeof val === "number" || typeof val === "boolean"
          ? String(val)
          : "";
      return encodeURIComponent(str);
    });

    const remaining: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(paramObj)) {
      if (!consumedKeys.has(key) && val !== undefined) {
        remaining[key] = val;
      }
    }

    const upper = method.toUpperCase();
    const isQueryMethod = upper === "GET" || upper === "DELETE" || upper === "HEAD";
    if (isQueryMethod) {
      const search = new URLSearchParams();
      for (const [key, val] of Object.entries(remaining)) {
        if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
          search.set(key, String(val));
        }
      }
      const queryStr = search.toString();
      return { url: `${baseUrl}${interpolatedPath}${queryStr.length > 0 ? `?${queryStr}` : ""}` };
    }

    return { url: `${baseUrl}${interpolatedPath}`, body: JSON.stringify(remaining) };
  }

  static #parseRpcError(statusCode: number, body: unknown): RpcError {
    if (typeof body === "object" && body !== null) {
      const code =
        "code" in body && typeof body.code === "string" ? body.code : `HTTP_${statusCode}`;
      let message = `RPC request failed with HTTP ${statusCode}.`;
      if ("detail" in body && typeof body.detail === "string") {
        message = body.detail;
      } else if ("message" in body && typeof body.message === "string") {
        message = body.message;
      }
      const rawFaultClass =
        "faultClass" in body && typeof body.faultClass === "string" ? body.faultClass : undefined;
      let faultClass: FaultClass = "InternalFault";
      if (
        rawFaultClass === "ValidationFault" ||
        rawFaultClass === "AuthorizationFault" ||
        rawFaultClass === "DomainConflict" ||
        rawFaultClass === "TransientInfrastructureFault" ||
        rawFaultClass === "InternalFault"
      ) {
        faultClass = rawFaultClass;
      } else if (statusCode === 400) {
        faultClass = "ValidationFault";
      } else if (statusCode === 401 || statusCode === 403) {
        faultClass = "AuthorizationFault";
      } else if (statusCode === 409 || statusCode === 422) {
        faultClass = "DomainConflict";
      } else if (statusCode === 429 || statusCode === 503) {
        faultClass = "TransientInfrastructureFault";
      }
      const retryable =
        "retryable" in body && typeof body.retryable === "boolean"
          ? body.retryable
          : faultClass === "TransientInfrastructureFault";
      const retryAfterMs =
        "retryAfterMs" in body && typeof body.retryAfterMs === "number"
          ? body.retryAfterMs
          : undefined;
      const correlationId =
        "correlationId" in body && typeof body.correlationId === "string"
          ? body.correlationId
          : undefined;

      return {
        code,
        faultClass,
        message,
        statusCode,
        retryable,
        ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
        ...(correlationId === undefined ? {} : { correlationId }),
      };
    }

    return {
      code: `HTTP_${statusCode}`,
      faultClass: statusCode >= 500 ? "TransientInfrastructureFault" : "InternalFault",
      message: `RPC request failed with HTTP ${statusCode}.`,
      statusCode,
      retryable: statusCode === 429 || statusCode === 503,
    };
  }
}

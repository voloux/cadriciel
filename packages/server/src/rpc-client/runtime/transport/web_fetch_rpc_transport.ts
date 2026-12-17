import { CborCodec } from "../../../api-contract/index.js";
import { err, ok } from "../../../result-pipeline/index.js";
import { RpcClientError } from "../errors/rpc_client_error.js";

import type { FaultClass, FieldValidationIssue } from "../../../result-pipeline/index.js";
import type { RpcCallOptions } from "../types/rpc_call_options.js";
import type { RpcError } from "../types/rpc_error.js";
import type { RpcResult } from "../types/rpc_result.js";
import type { RpcTransport } from "../types/rpc_transport.js";

export class WebFetchRpcTransport implements RpcTransport {
  static readonly #DEFAULT_TIMEOUT_MS = 10_000;
  static readonly #DEFAULT_MAX_BACKOFF_MS = 30_000;

  readonly #baseUrl: string;
  readonly #defaultTimeoutMs: number;
  readonly #maxBackoffMs: number;
  readonly #encoding: "json" | "cbor";
  readonly #fetchImpl: typeof globalThis.fetch;

  constructor(options: {
    readonly baseUrl: string;
    readonly defaultTimeoutMs?: number;
    readonly maxBackoffMs?: number;
    readonly encoding?: "json" | "cbor";
    readonly fetchImpl?: typeof globalThis.fetch;
  }) {
    this.#baseUrl = options.baseUrl.replace(/\/$/, "");
    const rawTimeout = options.defaultTimeoutMs;
    this.#defaultTimeoutMs =
      rawTimeout !== undefined && Number.isFinite(rawTimeout) && rawTimeout > 0
        ? rawTimeout
        : WebFetchRpcTransport.#DEFAULT_TIMEOUT_MS;
    const rawMaxBackoff = options.maxBackoffMs;
    this.#maxBackoffMs =
      rawMaxBackoff !== undefined && Number.isFinite(rawMaxBackoff) && rawMaxBackoff >= 0
        ? rawMaxBackoff
        : WebFetchRpcTransport.#DEFAULT_MAX_BACKOFF_MS;
    this.#encoding = options.encoding ?? "json";
    this.#fetchImpl = options.fetchImpl ?? (async (input, init) => globalThis.fetch(input, init));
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
    const method = request.method.toUpperCase();
    const encoding = request.options?.encoding ?? this.#encoding;
    const built = WebFetchRpcTransport.#buildUrlAndBody(
      this.#baseUrl,
      method,
      request.path,
      request.params,
      encoding,
    );
    if (!built.ok) {
      return err(built.error);
    }

    const idempotencyKey =
      request.options?.idempotencyKey ??
      (request.idempotencyRequired ? globalThis.crypto.randomUUID() : undefined);
    const rawMaxRetries =
      request.options?.maxRetries ?? (request.idempotencyRequired || method === "GET" ? 2 : 0);
    const maxRetries = Number.isFinite(rawMaxRetries) ? Math.max(0, Math.floor(rawMaxRetries)) : 0;
    const rawTimeoutMs = request.options?.timeoutMs;
    const timeoutMs =
      rawTimeoutMs !== undefined && Number.isFinite(rawTimeoutMs) && rawTimeoutMs > 0
        ? rawTimeoutMs
        : this.#defaultTimeoutMs;
    const callerSignal = request.options?.signal;

    const defaultHeaders: Record<string, string> = {
      accept: encoding === "cbor" ? "application/cbor" : "application/json",
      ...(built.body === undefined
        ? {}
        : { "content-type": encoding === "cbor" ? "application/cbor" : "application/json" }),
    };
    const headers = WebFetchRpcTransport.#mergeHeaders(
      defaultHeaders,
      request.headers,
      request.options?.headers,
    );
    if (idempotencyKey !== undefined) {
      headers["idempotency-key"] = idempotencyKey;
    }

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      if (callerSignal?.aborted === true) {
        return err(WebFetchRpcTransport.#abortedError("RPC call was aborted by caller signal."));
      }

      // oxlint-disable-next-line no-await-in-loop
      const outcome = await this.#executeSingleAttempt({
        url: built.url,
        method,
        headers,
        ...(built.body === undefined ? {} : { body: built.body }),
        encoding,
        timeoutMs,
        ...(callerSignal === undefined ? {} : { callerSignal }),
      });

      if (outcome.kind === "aborted") {
        return err(WebFetchRpcTransport.#abortedError("RPC call was aborted by caller signal."));
      }

      if (outcome.kind === "network_error") {
        if (attempt < maxRetries) {
          const delayMs = this.#computeBackoffMs(attempt, 25, undefined);
          // oxlint-disable-next-line no-await-in-loop
          const sleepAborted = await WebFetchRpcTransport.#sleepCancellable(delayMs, callerSignal);
          if (sleepAborted) {
            return err(
              WebFetchRpcTransport.#abortedError("RPC call was aborted by caller signal."),
            );
          }
          continue;
        }
        return err(outcome.error);
      }

      // Response decoding is strictly OUTSIDE the network retry catch so malformed
      // or non-JSON responses (e.g. HTML 200/403/502) are never misclassified as NETWORK_ERROR.
      const decoded = WebFetchRpcTransport.#decodeBody(outcome);
      if (outcome.ok) {
        if (!decoded.ok) {
          return err({
            code: "RESPONSE_DECODE_ERROR",
            faultClass: "InternalFault",
            message: decoded.message,
            statusCode: outcome.status,
            retryable: false,
          });
        }
        return ok(decoded.value);
      }

      const parsedBody = decoded.ok ? decoded.value : undefined;
      const retryAfterHeaderMs = WebFetchRpcTransport.#parseRetryAfterHeader(
        outcome.retryAfterHeader,
      );
      const rpcError = WebFetchRpcTransport.#parseRpcError(
        outcome.status,
        parsedBody,
        retryAfterHeaderMs,
      );

      if (rpcError.retryable && attempt < maxRetries) {
        const delayMs = this.#computeBackoffMs(attempt, 50, rpcError.retryAfterMs);
        // oxlint-disable-next-line no-await-in-loop
        const sleepAborted = await WebFetchRpcTransport.#sleepCancellable(delayMs, callerSignal);
        if (sleepAborted) {
          return err(WebFetchRpcTransport.#abortedError("RPC call was aborted by caller signal."));
        }
        continue;
      }

      return err(rpcError);
    }

    return err({
      code: "NETWORK_ERROR",
      faultClass: "TransientInfrastructureFault",
      message: "RPC request exhausted retry attempts.",
      statusCode: 503,
      retryable: true,
    });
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
      "json",
    );
    if (!built.ok) {
      throw new RpcClientError(built.error);
    }

    const callerSignal = request.options?.signal;
    if (callerSignal?.aborted === true) {
      throw new RpcClientError(
        WebFetchRpcTransport.#abortedError("RPC stream was aborted by caller signal."),
      );
    }

    const headers = WebFetchRpcTransport.#mergeHeaders(
      request.headers,
      { accept: "text/event-stream" },
      request.options?.headers,
    );

    const streamController = new AbortController();
    const streamState: {
      callerAborted: boolean;
      timedOut: boolean;
      timer: ReturnType<typeof setTimeout> | undefined;
    } = { callerAborted: false, timedOut: false, timer: undefined };
    const isCallerAborted = (): boolean =>
      streamState.callerAborted || callerSignal?.aborted === true;
    const onCallerAbort = (): void => {
      streamState.callerAborted = true;
      streamController.abort(callerSignal?.reason);
    };
    if (callerSignal !== undefined) {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }

    const explicitTimeoutMs =
      request.options?.timeoutMs !== undefined &&
      Number.isFinite(request.options.timeoutMs) &&
      request.options.timeoutMs > 0
        ? request.options.timeoutMs
        : undefined;
    const connectTimeoutMs = explicitTimeoutMs ?? this.#defaultTimeoutMs;
    streamState.timer = setTimeout(() => {
      streamState.timedOut = true;
      streamController.abort(
        new DOMException(`RPC stream timed out after ${connectTimeoutMs}ms.`, "TimeoutError"),
      );
    }, connectTimeoutMs);

    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;

    try {
      let response: Response;
      try {
        response = await this.#fetchImpl(built.url, {
          method: "GET",
          headers,
          signal: streamController.signal,
        });
      } catch {
        if (isCallerAborted()) {
          throw new RpcClientError(
            WebFetchRpcTransport.#abortedError("RPC stream was aborted by caller signal."),
          );
        }
        if (streamState.timedOut) {
          throw new RpcClientError({
            code: "RPC_TIMEOUT",
            faultClass: "TransientInfrastructureFault",
            message: `RPC stream timed out after ${connectTimeoutMs}ms.`,
            statusCode: 504,
            retryable: true,
          });
        }
        throw new RpcClientError({
          code: "NETWORK_ERROR",
          faultClass: "TransientInfrastructureFault",
          message: "Network error during RPC stream.",
          statusCode: 503,
          retryable: true,
        });
      }

      if (explicitTimeoutMs === undefined) {
        clearTimeout(streamState.timer);
        streamState.timer = undefined;
      }

      if (!response.ok) {
        let rawErrorText = "";
        try {
          rawErrorText = await response.text();
        } catch {
          rawErrorText = "";
        }
        let parsedBody: unknown = undefined;
        if (rawErrorText.length > 0) {
          try {
            parsedBody = JSON.parse(rawErrorText);
          } catch {
            parsedBody = undefined;
          }
        }
        const retryAfterHeaderMs = WebFetchRpcTransport.#parseRetryAfterHeader(
          response.headers.get("retry-after"),
        );
        throw new RpcClientError(
          WebFetchRpcTransport.#parseRpcError(response.status, parsedBody, retryAfterHeaderMs),
        );
      }

      if (response.body === null) {
        return;
      }

      reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let lastEventId: string | undefined;
      let lastRetryMs: number | undefined;

      for (;;) {
        // oxlint-disable-next-line no-await-in-loop
        const chunk = await WebFetchRpcTransport.#readChunkWithAbort(
          reader,
          streamController.signal,
        );
        if (chunk.aborted) {
          if (isCallerAborted()) {
            throw new RpcClientError(
              WebFetchRpcTransport.#abortedError("RPC stream was aborted by caller signal."),
            );
          }
          if (streamState.timedOut) {
            throw new RpcClientError({
              code: "RPC_TIMEOUT",
              faultClass: "TransientInfrastructureFault",
              message: `RPC stream timed out after ${connectTimeoutMs}ms.`,
              statusCode: 504,
              retryable: true,
            });
          }
          throw new RpcClientError({
            code: "NETWORK_ERROR",
            faultClass: "TransientInfrastructureFault",
            message: "Network error while reading RPC stream.",
            statusCode: 503,
            retryable: true,
          });
        }

        if (chunk.done) {
          buffer += decoder.decode();
          const normalizedFinal = buffer.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
          const finalFrames = normalizedFinal.split("\n\n");
          for (const frame of finalFrames) {
            const parsed = WebFetchRpcTransport.#parseSseFrame(frame, lastEventId, lastRetryMs);
            lastEventId = parsed.lastEventId;
            lastRetryMs = parsed.lastRetryMs;
            if (parsed.hasEvent) {
              if (request.options?.onSseEvent !== undefined) {
                request.options.onSseEvent({
                  ...(parsed.id === undefined ? {} : { id: parsed.id }),
                  ...(parsed.event === undefined ? {} : { event: parsed.event }),
                  ...(parsed.retryMs === undefined ? {} : { retryMs: parsed.retryMs }),
                });
              }
              yield parsed.payload;
            }
          }
          break;
        }

        buffer += decoder.decode(chunk.value, { stream: true });
        const hasTrailingCr = buffer.endsWith("\r");
        const workingSlice = hasTrailingCr ? buffer.slice(0, -1) : buffer;
        const carryCr = hasTrailingCr ? "\r" : "";
        let normalized = workingSlice.replaceAll("\r\n", "\n").replaceAll("\r", "\n");

        let boundaryIdx = normalized.indexOf("\n\n");
        while (boundaryIdx !== -1) {
          const frame = normalized.slice(0, boundaryIdx);
          normalized = normalized.slice(boundaryIdx + 2);
          const parsed = WebFetchRpcTransport.#parseSseFrame(frame, lastEventId, lastRetryMs);
          lastEventId = parsed.lastEventId;
          lastRetryMs = parsed.lastRetryMs;
          if (parsed.hasEvent) {
            if (request.options?.onSseEvent !== undefined) {
              request.options.onSseEvent({
                ...(parsed.id === undefined ? {} : { id: parsed.id }),
                ...(parsed.event === undefined ? {} : { event: parsed.event }),
                ...(parsed.retryMs === undefined ? {} : { retryMs: parsed.retryMs }),
              });
            }
            yield parsed.payload;
          }
          boundaryIdx = normalized.indexOf("\n\n");
        }

        buffer = `${normalized}${carryCr}`;
      }
    } finally {
      if (streamState.timer !== undefined) {
        clearTimeout(streamState.timer);
        streamState.timer = undefined;
      }
      if (callerSignal !== undefined) {
        callerSignal.removeEventListener("abort", onCallerAbort);
      }
      if (reader !== undefined) {
        try {
          await reader.cancel();
        } catch {
          // Ignore errors when cancelling an already closed or errored stream reader.
        } finally {
          try {
            reader.releaseLock();
          } catch {
            // Ignore lock release errors if already released.
          }
        }
      }
    }
  }

  async #executeSingleAttempt(attemptInput: {
    readonly url: string;
    readonly method: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly body?: string | Uint8Array<ArrayBuffer>;
    readonly encoding: "json" | "cbor";
    readonly timeoutMs: number;
    readonly callerSignal?: AbortSignal;
  }): Promise<
    | {
        readonly kind: "response";
        readonly ok: boolean;
        readonly status: number;
        readonly isCbor: boolean;
        readonly retryAfterHeader: string | null;
        readonly rawText?: string;
        readonly rawBytes?: Uint8Array;
      }
    | { readonly kind: "aborted" }
    | { readonly kind: "network_error"; readonly error: RpcError }
  > {
    const attemptController = new AbortController();
    const attemptState: { timedOut: boolean; callerAborted: boolean } = {
      timedOut: false,
      callerAborted: false,
    };

    const timer = setTimeout(() => {
      attemptState.timedOut = true;
      attemptController.abort(
        new DOMException(
          `RPC request timed out after ${attemptInput.timeoutMs}ms.`,
          "TimeoutError",
        ),
      );
    }, attemptInput.timeoutMs);

    const callerSignal = attemptInput.callerSignal;
    const onCallerAbort = (): void => {
      attemptState.callerAborted = true;
      attemptController.abort(callerSignal?.reason);
    };

    if (callerSignal !== undefined) {
      if (callerSignal.aborted) {
        clearTimeout(timer);
        return { kind: "aborted" };
      }
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }

    try {
      const response = await this.#fetchImpl(attemptInput.url, {
        method: attemptInput.method,
        headers: attemptInput.headers,
        ...(attemptInput.body === undefined ? {} : { body: attemptInput.body }),
        signal: attemptController.signal,
      });

      const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
      const retryAfterHeader = response.headers.get("retry-after");
      const isCbor =
        contentType.includes("application/cbor") ||
        (attemptInput.encoding === "cbor" && !contentType.includes("json"));

      if (isCbor) {
        const buffer = await response.arrayBuffer();
        return {
          kind: "response",
          ok: response.ok,
          status: response.status,
          isCbor: true,
          retryAfterHeader,
          rawBytes: new Uint8Array(buffer),
        };
      }

      const rawText = await response.text();
      return {
        kind: "response",
        ok: response.ok,
        status: response.status,
        isCbor: false,
        retryAfterHeader,
        rawText,
      };
    } catch {
      if (attemptState.callerAborted || callerSignal?.aborted === true) {
        return { kind: "aborted" };
      }
      if (attemptState.timedOut) {
        return {
          kind: "network_error",
          error: {
            code: "RPC_TIMEOUT",
            faultClass: "TransientInfrastructureFault",
            message: `RPC request timed out after ${attemptInput.timeoutMs}ms.`,
            statusCode: 504,
            retryable: true,
          },
        };
      }
      return {
        kind: "network_error",
        error: {
          code: "NETWORK_ERROR",
          faultClass: "TransientInfrastructureFault",
          message: "Network error during RPC call.",
          statusCode: 503,
          retryable: true,
        },
      };
    } finally {
      clearTimeout(timer);
      if (callerSignal !== undefined) {
        callerSignal.removeEventListener("abort", onCallerAbort);
      }
    }
  }

  #computeBackoffMs(
    attempt: number,
    baseMs: number,
    serverRetryAfterMs: number | undefined,
  ): number {
    const uncappedExpMs = baseMs * 2 ** attempt;
    const cappedExpMs = Math.min(this.#maxBackoffMs, uncappedExpMs);
    const minJitterMs = Math.min(10, cappedExpMs);
    const jitteredMs =
      cappedExpMs <= 0
        ? 0
        : Math.min(
            this.#maxBackoffMs,
            Math.max(minJitterMs, Math.floor(Math.random() * cappedExpMs)),
          );
    if (
      serverRetryAfterMs !== undefined &&
      Number.isFinite(serverRetryAfterMs) &&
      serverRetryAfterMs > 0
    ) {
      return Math.max(serverRetryAfterMs, jitteredMs);
    }
    return jitteredMs;
  }

  static #abortedError(message: string): RpcError {
    return {
      code: "RPC_ABORTED",
      faultClass: "TransientInfrastructureFault",
      message,
      statusCode: 499,
      retryable: false,
    };
  }

  static async #sleepCancellable(
    delayMs: number,
    signal: AbortSignal | undefined,
  ): Promise<boolean> {
    if (signal?.aborted === true) {
      return true;
    }
    if (delayMs <= 0) {
      return false;
    }

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const cleanupRef: { onAbort?: () => void } = {};

      const timer = setTimeout(() => {
        if (settled) {
          return;
        }
        settled = true;
        if (signal !== undefined && cleanupRef.onAbort !== undefined) {
          signal.removeEventListener("abort", cleanupRef.onAbort);
        }
        resolve(false);
      }, delayMs);

      const onAbort = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(true);
      };
      cleanupRef.onAbort = onAbort;

      if (signal !== undefined) {
        signal.addEventListener("abort", onAbort, { once: true });
      }
    });
  }

  static async #readChunkWithAbort(
    reader: ReadableStreamDefaultReader<Uint8Array>,
    signal: AbortSignal,
  ): Promise<
    | { readonly aborted: true }
    | { readonly aborted: false; readonly done: true }
    | { readonly aborted: false; readonly done: false; readonly value: Uint8Array }
  > {
    if (signal.aborted) {
      return { aborted: true };
    }

    let onAbort: (() => void) | undefined;
    const abortPromise = new Promise<{ readonly aborted: true }>((resolve) => {
      onAbort = (): void => {
        resolve({ aborted: true });
      };
      signal.addEventListener("abort", onAbort, { once: true });
    });

    const readNext = async (): Promise<
      | { readonly aborted: true }
      | { readonly aborted: false; readonly done: true }
      | { readonly aborted: false; readonly done: false; readonly value: Uint8Array }
    > => {
      try {
        const res = await reader.read();
        if (res.done) {
          return { aborted: false, done: true };
        }
        return { aborted: false, done: false, value: res.value };
      } catch {
        return { aborted: true };
      }
    };

    try {
      return await Promise.race([readNext(), abortPromise]);
    } finally {
      if (onAbort !== undefined) {
        signal.removeEventListener("abort", onAbort);
      }
    }
  }

  static #parseSseFrame(
    frame: string,
    previousEventId: string | undefined,
    previousRetryMs: number | undefined,
  ): {
    readonly hasEvent: boolean;
    readonly payload: unknown;
    readonly id?: string;
    readonly event?: string;
    readonly retryMs?: number;
    readonly lastEventId: string | undefined;
    readonly lastRetryMs: number | undefined;
  } {
    let lastEventId = previousEventId;
    let lastRetryMs = previousRetryMs;
    let frameEvent: string | undefined;
    let frameRetryMs: number | undefined;
    const dataLines: string[] = [];

    for (const line of frame.split("\n")) {
      if (line.length === 0 || line.startsWith(":")) {
        continue;
      }
      const colonIdx = line.indexOf(":");
      const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
      let value = colonIdx === -1 ? "" : line.slice(colonIdx + 1);
      if (value.startsWith(" ")) {
        value = value.slice(1);
      }

      if (field === "data") {
        dataLines.push(value);
      } else if (field === "event") {
        frameEvent = value;
      } else if (field === "id") {
        if (!value.includes("\0")) {
          lastEventId = value;
        }
      } else if (field === "retry") {
        if (/^\d+$/.test(value)) {
          frameRetryMs = Number(value);
          lastRetryMs = frameRetryMs;
        }
      }
    }

    if (dataLines.length === 0) {
      return { hasEvent: false, payload: undefined, lastEventId, lastRetryMs };
    }

    const rawData = dataLines.join("\n");
    if (rawData.length === 0) {
      return { hasEvent: false, payload: undefined, lastEventId, lastRetryMs };
    }

    let payload: unknown;
    try {
      payload = JSON.parse(rawData);
    } catch {
      payload = rawData;
    }

    return {
      hasEvent: true,
      payload,
      ...(lastEventId === undefined ? {} : { id: lastEventId }),
      ...(frameEvent === undefined ? {} : { event: frameEvent }),
      ...(frameRetryMs === undefined ? {} : { retryMs: frameRetryMs }),
      lastEventId,
      lastRetryMs,
    };
  }

  static #mergeHeaders(
    ...sources: ReadonlyArray<Readonly<Record<string, string>> | undefined>
  ): Record<string, string> {
    const merged: Record<string, string> = {};
    for (const source of sources) {
      if (source === undefined) {
        continue;
      }
      for (const [key, value] of Object.entries(source)) {
        merged[key.toLowerCase()] = value;
      }
    }
    return merged;
  }

  static #decodeBody(outcome: {
    readonly isCbor: boolean;
    readonly rawText?: string;
    readonly rawBytes?: Uint8Array;
  }):
    | { readonly ok: true; readonly value: unknown }
    | { readonly ok: false; readonly message: string } {
    if (outcome.isCbor) {
      const bytes = outcome.rawBytes;
      if (bytes === undefined || bytes.byteLength === 0) {
        return { ok: true, value: undefined };
      }
      try {
        return { ok: true, value: CborCodec.decode(bytes) };
      } catch {
        return { ok: false, message: "Failed to decode CBOR RPC response body." };
      }
    }

    const rawText = outcome.rawText ?? "";
    if (rawText.length === 0) {
      return { ok: true, value: undefined };
    }
    try {
      return { ok: true, value: JSON.parse(rawText) };
    } catch {
      return { ok: false, message: "Failed to parse JSON RPC response body." };
    }
  }

  static #parseRetryAfterHeader(headerValue: string | null): number | undefined {
    if (headerValue === null) {
      return undefined;
    }
    const trimmed = headerValue.trim();
    if (trimmed.length === 0) {
      return undefined;
    }
    if (/^\d+$/.test(trimmed)) {
      const seconds = Number(trimmed);
      return Number.isFinite(seconds) ? Math.max(0, seconds * 1000) : undefined;
    }
    const timestampMs = Date.parse(trimmed);
    if (!Number.isNaN(timestampMs)) {
      return Math.max(0, timestampMs - Date.now());
    }
    return undefined;
  }

  static #buildUrlAndBody(
    baseUrl: string,
    method: string,
    pathTemplate: string,
    params: unknown,
    encoding: "json" | "cbor",
  ):
    | { readonly ok: true; readonly url: string; readonly body?: string | Uint8Array<ArrayBuffer> }
    | { readonly ok: false; readonly error: RpcError } {
    const paramObj: Record<string, unknown> =
      typeof params === "object" && params !== null && !Array.isArray(params) ? { ...params } : {};
    const consumedKeys = new Set<string>();
    const missingParams: FieldValidationIssue[] = [];

    const interpolatedPath = pathTemplate.replaceAll(/:([a-zA-Z0-9_]+)/g, (_match, key: string) => {
      consumedKeys.add(key);
      const val = paramObj[key];
      if (
        (typeof val !== "string" && typeof val !== "number" && typeof val !== "boolean") ||
        (typeof val === "string" && val.length === 0)
      ) {
        missingParams.push({
          path: key,
          code: "MISSING_PATH_PARAM",
          message: `Missing required path parameter ":${key}".`,
        });
        return "";
      }
      return encodeURIComponent(String(val));
    });

    if (missingParams.length > 0) {
      return {
        ok: false,
        error: {
          code: "MISSING_PATH_PARAM",
          faultClass: "ValidationFault",
          message: `Missing required path parameter(s): ${missingParams.map((issue) => issue.path).join(", ")}.`,
          statusCode: 400,
          retryable: false,
          fieldErrors: missingParams,
        },
      };
    }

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
        if (Array.isArray(val)) {
          for (const item of val) {
            if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
              search.append(key, String(item));
            }
          }
        } else if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
          search.set(key, String(val));
        }
      }
      const queryStr = search.toString();
      return {
        ok: true,
        url: `${baseUrl}${interpolatedPath}${queryStr.length > 0 ? `?${queryStr}` : ""}`,
      };
    }

    if (encoding === "cbor") {
      const encoded = new Uint8Array(CborCodec.encode(remaining));
      return { ok: true, url: `${baseUrl}${interpolatedPath}`, body: encoded };
    }

    return { ok: true, url: `${baseUrl}${interpolatedPath}`, body: JSON.stringify(remaining) };
  }

  static #extractFieldErrors(raw: unknown): readonly FieldValidationIssue[] | undefined {
    if (!Array.isArray(raw)) {
      return undefined;
    }
    const items: readonly unknown[] = raw;
    const issues: FieldValidationIssue[] = [];
    for (const item of items) {
      if (
        typeof item === "object" &&
        item !== null &&
        "path" in item &&
        typeof item.path === "string" &&
        "code" in item &&
        typeof item.code === "string" &&
        "message" in item &&
        typeof item.message === "string"
      ) {
        issues.push({ path: item.path, code: item.code, message: item.message });
      }
    }
    return issues.length > 0 ? issues : undefined;
  }

  static #defaultFaultForStatus(statusCode: number): {
    readonly faultClass: FaultClass;
    readonly retryable: boolean;
  } {
    if (statusCode === 400) {
      return { faultClass: "ValidationFault", retryable: false };
    }
    if (statusCode === 401 || statusCode === 403) {
      return { faultClass: "AuthorizationFault", retryable: false };
    }
    if (statusCode === 409 || statusCode === 422) {
      return { faultClass: "DomainConflict", retryable: false };
    }
    if (statusCode === 429 || statusCode === 502 || statusCode === 503 || statusCode === 504) {
      return { faultClass: "TransientInfrastructureFault", retryable: true };
    }
    return { faultClass: "InternalFault", retryable: false };
  }

  static #parseRpcError(
    statusCode: number,
    body: unknown,
    retryAfterHeaderMs: number | undefined,
  ): RpcError {
    const statusDefaults = WebFetchRpcTransport.#defaultFaultForStatus(statusCode);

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
      let faultClass: FaultClass = statusDefaults.faultClass;
      if (
        rawFaultClass === "ValidationFault" ||
        rawFaultClass === "AuthorizationFault" ||
        rawFaultClass === "DomainConflict" ||
        rawFaultClass === "TransientInfrastructureFault" ||
        rawFaultClass === "InternalFault"
      ) {
        faultClass = rawFaultClass;
      }
      const retryable =
        "retryable" in body && typeof body.retryable === "boolean"
          ? body.retryable
          : statusDefaults.retryable || faultClass === "TransientInfrastructureFault";

      const bodyRetryAfterMs =
        "retryAfterMs" in body &&
        typeof body.retryAfterMs === "number" &&
        Number.isFinite(body.retryAfterMs) &&
        body.retryAfterMs >= 0
          ? body.retryAfterMs
          : undefined;
      const retryAfterMs =
        bodyRetryAfterMs !== undefined && retryAfterHeaderMs !== undefined
          ? Math.max(bodyRetryAfterMs, retryAfterHeaderMs)
          : (retryAfterHeaderMs ?? bodyRetryAfterMs);

      const correlationId =
        "correlationId" in body && typeof body.correlationId === "string"
          ? body.correlationId
          : undefined;
      const fieldErrors =
        "fieldErrors" in body
          ? WebFetchRpcTransport.#extractFieldErrors(body.fieldErrors)
          : undefined;

      return {
        code,
        faultClass,
        message,
        statusCode,
        retryable,
        ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
        ...(correlationId === undefined ? {} : { correlationId }),
        ...(fieldErrors === undefined ? {} : { fieldErrors }),
      };
    }

    return {
      code: `HTTP_${statusCode}`,
      faultClass: statusDefaults.faultClass,
      message: `RPC request failed with HTTP ${statusCode}.`,
      statusCode,
      retryable: statusDefaults.retryable,
      ...(retryAfterHeaderMs === undefined ? {} : { retryAfterMs: retryAfterHeaderMs }),
    };
  }
}

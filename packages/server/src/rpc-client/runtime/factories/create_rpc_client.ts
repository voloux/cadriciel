import { err } from "../../../result-pipeline/index.js";
import { RpcClientError } from "../errors/rpc_client_error.js";
import { WebFetchRpcTransport } from "../transport/web_fetch_rpc_transport.js";

import type { ServiceCatalogDef } from "../../../api-contract/index.js";
import type { RpcCallOptions } from "../types/rpc_call_options.js";
import type { RpcClient } from "../types/rpc_client.js";
import type { RpcClientConfig } from "../types/rpc_client_config.js";
import type { RpcError } from "../types/rpc_error.js";
import type { RpcResult } from "../types/rpc_result.js";

export function createRpcClient<TCatalog extends ServiceCatalogDef>(
  catalog: TCatalog,
  config: RpcClientConfig & { readonly errorMode: "throw" },
): RpcClient<TCatalog, "throw">;
export function createRpcClient<TCatalog extends ServiceCatalogDef>(
  catalog: TCatalog,
  config: RpcClientConfig,
): RpcClient<TCatalog>;
export function createRpcClient<TCatalog extends ServiceCatalogDef>(
  catalog: TCatalog,
  config: RpcClientConfig,
): RpcClient<TCatalog, "result" | "throw"> {
  const reservedOperationNames = new Set(["withThrow", "withResult"]);
  for (const opName of Object.keys(catalog.operations)) {
    if (reservedOperationNames.has(opName)) {
      throw new Error(
        `Service catalog "${catalog.name}" defines reserved operation name "${opName}". Rename the operation so it does not overwrite client mode-switching methods.`,
      );
    }
  }

  const transport =
    config.transport ??
    new WebFetchRpcTransport({
      baseUrl: config.baseUrl,
      ...(config.defaultTimeoutMs === undefined
        ? {}
        : { defaultTimeoutMs: config.defaultTimeoutMs }),
      ...(config.maxBackoffMs === undefined ? {} : { maxBackoffMs: config.maxBackoffMs }),
      ...(config.encoding === undefined ? {} : { encoding: config.encoding }),
      ...(config.fetchImpl === undefined ? {} : { fetchImpl: config.fetchImpl }),
    });

  const resolveHeaders = async (): Promise<
    | { readonly ok: true; readonly headers: Readonly<Record<string, string>> }
    | { readonly ok: false; readonly error: RpcError }
  > => {
    const headers: Record<string, string> = {};
    if (config.headers !== undefined) {
      for (const [key, value] of Object.entries(config.headers)) {
        headers[key.toLowerCase()] = value;
      }
    }
    if (config.auth !== undefined) {
      try {
        const auth = await config.auth();
        if (auth.type === "bearer") {
          headers["authorization"] = `Bearer ${auth.token}`;
        } else if (auth.type === "api-key") {
          headers["x-api-key"] = auth.key;
        }
      } catch (error: unknown) {
        const detail =
          error instanceof Error && error.message.length > 0
            ? `RPC auth provider failed: ${error.message}`
            : "RPC auth provider failed.";
        return {
          ok: false,
          error: {
            code: "AUTH_PROVIDER_ERROR",
            faultClass: "AuthorizationFault",
            message: detail,
            statusCode: 401,
            retryable: false,
          },
        };
      }
    }
    return { ok: true, headers };
  };

  const buildMode = <TMode extends "result" | "throw">(mode: TMode): RpcClient<TCatalog, TMode> => {
    const finalize = (result: RpcResult<unknown>): unknown => {
      if (mode === "throw") {
        if (!result.ok) {
          throw new RpcClientError(result.error);
        }
        return result.value;
      }
      return result;
    };

    const clientObj: Record<string, unknown> = {
      withThrow: () => buildMode("throw"),
      withResult: () => buildMode("result"),
    };

    for (const [opName, contract] of Object.entries(catalog.operations)) {
      if (contract.protocol === "ws" || contract.protocol === "sse") {
        const streamProtocol = contract.protocol;
        clientObj[opName] = async function* (
          params: unknown,
          options?: RpcCallOptions,
        ): AsyncIterable<unknown> {
          if (transport.stream === undefined) {
            throw new RpcClientError({
              code: "STREAM_UNSUPPORTED",
              faultClass: "InternalFault",
              message: `Configured RPC transport does not support streaming protocol "${streamProtocol}".`,
              statusCode: 501,
              retryable: false,
            });
          }
          const headerResult = await resolveHeaders();
          if (!headerResult.ok) {
            throw new RpcClientError(headerResult.error);
          }

          let effectiveHeaders = headerResult.headers;
          let effectiveParams = params;
          let effectiveOptions = options;

          if (config.onBeforeRequest !== undefined) {
            try {
              const modified = await config.onBeforeRequest({
                operation: opName,
                protocol: streamProtocol,
                method: "GET",
                path: contract.path,
                params: effectiveParams,
                headers: effectiveHeaders,
                ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),
              });
              if (modified !== undefined) {
                if (modified.headers !== undefined) {
                  const nextHeaders: Record<string, string> = {};
                  for (const [key, value] of Object.entries(modified.headers)) {
                    nextHeaders[key.toLowerCase()] = value;
                  }
                  effectiveHeaders = nextHeaders;
                }
                if ("params" in modified) {
                  effectiveParams = modified.params;
                }
                if (modified.options !== undefined) {
                  effectiveOptions = modified.options;
                }
              }
            } catch (error: unknown) {
              throw new RpcClientError({
                code: "REQUEST_INTERCEPTOR_ERROR",
                faultClass: "InternalFault",
                message:
                  error instanceof Error && error.message.length > 0
                    ? `RPC onBeforeRequest interceptor failed: ${error.message}`
                    : "RPC onBeforeRequest interceptor failed.",
                statusCode: 500,
                retryable: false,
              });
            }
          }

          yield* transport.stream({
            protocol: streamProtocol,
            path: contract.path,
            params: effectiveParams,
            headers: effectiveHeaders,
            ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),
          });
        };
      } else {
        const method = (contract.method ?? "POST").toUpperCase();
        clientObj[opName] = async (params: unknown, options?: RpcCallOptions): Promise<unknown> => {
          const headerResult = await resolveHeaders();
          if (!headerResult.ok) {
            return finalize(err(headerResult.error));
          }

          let effectiveHeaders = headerResult.headers;
          let effectiveParams = params;
          let effectiveOptions = options;

          if (config.onBeforeRequest !== undefined) {
            try {
              const modified = await config.onBeforeRequest({
                operation: opName,
                protocol: contract.protocol,
                method,
                path: contract.path,
                params: effectiveParams,
                headers: effectiveHeaders,
                ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),
              });
              if (modified !== undefined) {
                if (modified.headers !== undefined) {
                  const nextHeaders: Record<string, string> = {};
                  for (const [key, value] of Object.entries(modified.headers)) {
                    nextHeaders[key.toLowerCase()] = value;
                  }
                  effectiveHeaders = nextHeaders;
                }
                if ("params" in modified) {
                  effectiveParams = modified.params;
                }
                if (modified.options !== undefined) {
                  effectiveOptions = modified.options;
                }
              }
            } catch (error: unknown) {
              return finalize(
                err({
                  code: "REQUEST_INTERCEPTOR_ERROR",
                  faultClass: "InternalFault",
                  message:
                    error instanceof Error && error.message.length > 0
                      ? `RPC onBeforeRequest interceptor failed: ${error.message}`
                      : "RPC onBeforeRequest interceptor failed.",
                  statusCode: 500,
                  retryable: false,
                }),
              );
            }
          }

          const startedAtMs = globalThis.performance.now();
          let result = await transport.send({
            protocol: contract.protocol,
            method,
            path: contract.path,
            params: effectiveParams,
            headers: effectiveHeaders,
            idempotencyRequired: contract.idempotency?.required === true,
            ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),
          });

          if (config.onAfterResponse !== undefined) {
            const endedAtMs = globalThis.performance.now();
            const durationMs = Math.max(0, endedAtMs - startedAtMs);
            try {
              const modifiedResult = await config.onAfterResponse({
                operation: opName,
                protocol: contract.protocol,
                method,
                path: contract.path,
                params: effectiveParams,
                headers: effectiveHeaders,
                ...(effectiveOptions === undefined ? {} : { options: effectiveOptions }),
                result,
                durationMs,
              });
              if (modifiedResult !== undefined) {
                result = modifiedResult;
              }
            } catch (error: unknown) {
              return finalize(
                err({
                  code: "RESPONSE_INTERCEPTOR_ERROR",
                  faultClass: "InternalFault",
                  message:
                    error instanceof Error && error.message.length > 0
                      ? `RPC onAfterResponse interceptor failed: ${error.message}`
                      : "RPC onAfterResponse interceptor failed.",
                  statusCode: 500,
                  retryable: false,
                }),
              );
            }
          }

          return finalize(result);
        };
      }
    }

    const isClient = (_val: unknown): _val is RpcClient<TCatalog, TMode> =>
      catalog.name.length > 0 && mode.length > 0;
    if (!isClient(clientObj)) {
      throw new Error(`Failed to construct RPC client for "${catalog.name}".`);
    }
    return clientObj;
  };

  return buildMode(config.errorMode ?? "result");
}

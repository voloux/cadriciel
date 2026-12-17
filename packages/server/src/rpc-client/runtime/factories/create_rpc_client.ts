import { RpcClientError } from "../errors/rpc_client_error.js";
import { WebFetchRpcTransport } from "../transport/web_fetch_rpc_transport.js";

import type { ServiceCatalogDef } from "../../../api-contract/index.js";
import type { RpcCallOptions } from "../types/rpc_call_options.js";
import type { RpcClient } from "../types/rpc_client.js";
import type { RpcClientConfig } from "../types/rpc_client_config.js";

export function createRpcClient<TCatalog extends ServiceCatalogDef>(
  catalog: TCatalog,
  config: RpcClientConfig,
): RpcClient<TCatalog> {
  const transport =
    config.transport ??
    new WebFetchRpcTransport({
      baseUrl: config.baseUrl,
      ...(config.defaultTimeoutMs === undefined
        ? {}
        : { defaultTimeoutMs: config.defaultTimeoutMs }),
      ...(config.fetchImpl === undefined ? {} : { fetchImpl: config.fetchImpl }),
    });

  const resolveHeaders = async (): Promise<Readonly<Record<string, string>>> => {
    const headers: Record<string, string> = { ...config.headers };
    if (config.auth !== undefined) {
      const auth = await config.auth();
      if (auth.type === "bearer") {
        headers["authorization"] = `Bearer ${auth.token}`;
      } else if (auth.type === "api-key") {
        headers["x-api-key"] = auth.key;
      }
    }
    return headers;
  };

  const buildMode = <TMode extends "result" | "throw">(mode: TMode): RpcClient<TCatalog, TMode> => {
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
          const headers = await resolveHeaders();
          yield* transport.stream({
            protocol: streamProtocol,
            path: contract.path,
            params,
            headers,
            ...(options === undefined ? {} : { options }),
          });
        };
      } else {
        clientObj[opName] = async (params: unknown, options?: RpcCallOptions): Promise<unknown> => {
          const headers = await resolveHeaders();
          const result = await transport.send({
            protocol: contract.protocol,
            method: contract.method ?? "POST",
            path: contract.path,
            params,
            headers,
            idempotencyRequired: contract.idempotency?.required === true,
            ...(options === undefined ? {} : { options }),
          });
          if (mode === "throw") {
            if (!result.ok) {
              throw new RpcClientError(result.error);
            }
            return result.value;
          }
          return result;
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

  return buildMode("result");
}

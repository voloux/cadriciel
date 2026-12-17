import type { RpcAuthConfig } from "./rpc_auth_config.js";
import type { RpcCallOptions } from "./rpc_call_options.js";
import type { RpcRequestInterceptorContext } from "./rpc_request_interceptor_context.js";
import type { RpcResponseInterceptorContext } from "./rpc_response_interceptor_context.js";
import type { RpcResult } from "./rpc_result.js";
import type { RpcTransport } from "./rpc_transport.js";

export interface RpcClientConfig {
  readonly baseUrl: string;
  readonly auth?: () => Promise<RpcAuthConfig> | RpcAuthConfig;
  readonly defaultTimeoutMs?: number;
  readonly maxBackoffMs?: number;
  readonly encoding?: "json" | "cbor";
  readonly errorMode?: "result" | "throw";
  readonly headers?: Readonly<Record<string, string>>;
  readonly transport?: RpcTransport;
  readonly fetchImpl?: typeof globalThis.fetch;
  readonly onBeforeRequest?: (
    context: RpcRequestInterceptorContext,
  ) =>
    | Promise<
        | {
            readonly headers?: Readonly<Record<string, string>>;
            readonly params?: unknown;
            readonly options?: RpcCallOptions;
          }
        | undefined
      >
    | {
        readonly headers?: Readonly<Record<string, string>>;
        readonly params?: unknown;
        readonly options?: RpcCallOptions;
      }
    | undefined;
  readonly onAfterResponse?: (
    context: RpcResponseInterceptorContext,
  ) => Promise<RpcResult<unknown> | undefined> | RpcResult<unknown> | undefined;
}

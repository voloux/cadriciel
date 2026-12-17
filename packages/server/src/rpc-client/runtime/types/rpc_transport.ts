import type { RpcCallOptions } from "./rpc_call_options.js";
import type { RpcResult } from "./rpc_result.js";

export interface RpcTransport {
  readonly send: (request: {
    readonly protocol: "http" | "ws" | "sse" | "grpc" | "event";
    readonly method: string;
    readonly path: string;
    readonly params: unknown;
    readonly headers: Readonly<Record<string, string>>;
    readonly idempotencyRequired: boolean;
    readonly options?: RpcCallOptions;
  }) => Promise<RpcResult<unknown>>;
  readonly stream?: (request: {
    readonly protocol: "ws" | "sse";
    readonly path: string;
    readonly params: unknown;
    readonly headers: Readonly<Record<string, string>>;
    readonly options?: RpcCallOptions;
  }) => AsyncIterable<unknown>;
}

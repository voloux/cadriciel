import type { RpcCallOptions } from "./rpc_call_options.js";
import type { RpcResult } from "./rpc_result.js";

export interface RpcResponseInterceptorContext {
  readonly operation: string;
  readonly protocol: "http" | "ws" | "sse" | "grpc" | "event";
  readonly method: string;
  readonly path: string;
  readonly params: unknown;
  readonly headers: Readonly<Record<string, string>>;
  readonly options?: RpcCallOptions;
  readonly result: RpcResult<unknown>;
  readonly durationMs: number;
}

import type { RpcCallOptions } from "./rpc_call_options.js";

export interface RpcRequestInterceptorContext {
  readonly operation: string;
  readonly protocol: "http" | "ws" | "sse" | "grpc" | "event";
  readonly method: string;
  readonly path: string;
  readonly params: unknown;
  readonly headers: Readonly<Record<string, string>>;
  readonly options?: RpcCallOptions;
}

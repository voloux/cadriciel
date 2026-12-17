import type { RpcAuthConfig } from "./rpc_auth_config.js";
import type { RpcTransport } from "./rpc_transport.js";

export interface RpcClientConfig {
  readonly baseUrl: string;
  readonly auth?: () => Promise<RpcAuthConfig> | RpcAuthConfig;
  readonly defaultTimeoutMs?: number;
  readonly errorMode?: "result" | "throw";
  readonly headers?: Readonly<Record<string, string>>;
  readonly transport?: RpcTransport;
  readonly fetchImpl?: typeof globalThis.fetch;
}

import type { ClockPort } from "../../domain/index.js";

export interface ValkeyAdapterConfig {
  readonly nodes: ReadonlyArray<string | { readonly secretPath: string }>;
  readonly tls?: {
    readonly minVersion?: "TLSv1.3";
    readonly preferHybridPqc?: boolean;
    readonly ecdhCurve?: string;
    readonly keyExchangeGroups?: readonly string[];
  };
  readonly singleflight?: boolean;
  readonly ttlJitterPercent?: number;
  readonly keyPrefix?: string;
  readonly clock?: ClockPort;
  readonly commandExecutor?: (command: readonly string[]) => Promise<unknown>;
}

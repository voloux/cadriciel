import type { ClockPort } from "../../domain/index.js";
import type { PoolConfig } from "./pool_config.js";

export interface PostgresAdapterConfig {
  readonly primaryUrl: string | { readonly secretPath: string };
  readonly replicaUrls?: ReadonlyArray<string | { readonly secretPath: string }>;
  readonly maxReplicaLagMs?: number;
  readonly pool?: PoolConfig;
  readonly tls?: {
    readonly minVersion?: "TLSv1.3";
    readonly preferHybridPqc?: boolean;
    readonly ecdhCurve?: string;
    readonly keyExchangeGroups?: readonly string[];
  };
  readonly migrations?: {
    readonly verifyChecksumsOnBoot?: boolean;
    readonly blockOnDrift?: boolean;
  };
  readonly slowQueryThresholdMs?: number;
  readonly authMode?: "password" | "iam";
  readonly clock?: ClockPort;
  readonly maxCompiledQueryHistory?: number;
  readonly queryExecutor?: (
    sql: string,
    params: readonly unknown[],
  ) => Promise<ReadonlyArray<Readonly<Record<string, unknown>>>>;
}

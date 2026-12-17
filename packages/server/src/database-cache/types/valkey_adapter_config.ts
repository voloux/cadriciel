export interface ValkeyAdapterConfig {
  readonly nodes: ReadonlyArray<string | { readonly secretPath: string }>;
  readonly tls?: {
    readonly minVersion?: "TLSv1.3";
    readonly preferHybridPqc?: boolean;
    readonly ecdhCurve?: string;
  };
  readonly singleflight?: boolean;
  readonly ttlJitterPercent?: number;
  readonly commandExecutor?: (command: readonly string[]) => Promise<unknown>;
}

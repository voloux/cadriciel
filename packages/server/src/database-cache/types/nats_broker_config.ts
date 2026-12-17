export interface NatsBrokerConfig {
  readonly servers: ReadonlyArray<string | { readonly secretPath: string }>;
  readonly subjectPrefix?: string;
  readonly outboxRelay?: {
    readonly pollIntervalMs?: number;
    readonly batchSize?: number;
    readonly maxAttempts?: number;
  };
  readonly tls?: {
    readonly minVersion?: "TLSv1.3";
    readonly preferHybridPqc?: boolean;
    readonly ecdhCurve?: string;
    readonly keyExchangeGroups?: readonly string[];
  };
}

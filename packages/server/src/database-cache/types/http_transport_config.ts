export interface HttpTransportConfig {
  readonly host?: string;
  readonly port: number;
  readonly http2?: boolean;
  readonly tls?: {
    readonly minVersion: "TLSv1.3";
    readonly keyExchangeGroups?: readonly string[];
    readonly ecdhCurve?: string;
    readonly certPem?: string;
    readonly keyPem?: string;
    readonly certRef?: { readonly secretPath: string };
    readonly keyRef?: { readonly secretPath: string };
  };
  readonly limits?: {
    readonly maxBodyBytes?: number;
    readonly maxHeaderBytes?: number;
    readonly maxConcurrency?: number;
    readonly maxWebSocketPayloadBytes?: number;
    readonly maxRequestsPerSocket?: number;
  };
  readonly timeouts?: {
    readonly headersTimeoutMs?: number;
    readonly requestTimeoutMs?: number;
    readonly keepAliveTimeoutMs?: number;
  };
  readonly headersTimeoutMs?: number;
  readonly requestTimeoutMs?: number;
  readonly keepAliveTimeoutMs?: number;
  readonly maxRequestsPerSocket?: number;
  readonly maxWebSocketPayloadBytes?: number;
  readonly allowedWsOrigins?: readonly string[];
  readonly sseHeartbeatMs?: number;
}
